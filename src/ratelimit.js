// src/ratelimit.js — 登录失败次数限制
//
// 以 KV 记录每个 IP 的连续失败次数，达到上限后锁定一段时间。
// 成功登录立即清除记录。KV 的 expirationTtl 负责过期自动清理。
//
// 设计取向：挡住穷举，但尽量不误伤本人
//   - 阶梯锁定：首次只锁 1 分钟，屡次才升到上限，手滑输错不必等一小时
//   - 同一个错误密码连续提交只计 1 次（浏览器/密码管理器重复提交、刷新重发表单）
//   - 失败计数有滑动窗口，隔了很久的旧失败不再累计
//   - KV 不可用时放行，不把自己锁在门外

const KEY_PREFIX = 'login_fail:';
const MIN_KV_TTL = 60; // KV expirationTtl 最小值为 60 秒
const FAIL_WINDOW_MINUTES = 15; // 超过这么久没再失败，计数重新开始
// 记住"这个 IP 之前被锁过"的时长。必须显著长于锁定本身，
// 否则记录先被 TTL 清掉，阶梯永远停在第一级，等于没有阶梯
const ESCALATION_MEMORY_HOURS = 6;

// 阶梯锁定时长（分钟）：第 1 次触发锁 1 分钟，第 2 次 5 分钟……上限由 LOCKOUT_MINUTES 截断
const LOCK_STEPS = [1, 5, 15, 60];

// 取客户端真实 IP。CF-Connecting-IP 由 Cloudflare 注入，客户端无法伪造
export function getClientIP(request) {
    return request.headers.get('CF-Connecting-IP')
        || request.headers.get('X-Real-IP')
        || 'unknown';
}

function keyFor(ip) {
    return KEY_PREFIX + ip;
}

// 对错误密码取指纹，用于识别"又提交了同一个错密码"。只存摘要，不存明文
async function fingerprint(password) {
    try {
        const data = new TextEncoder().encode(String(password ?? ''));
        const digest = await crypto.subtle.digest('SHA-256', data);
        return [...new Uint8Array(digest)].slice(0, 8)
            .map(b => b.toString(16).padStart(2, '0')).join('');
    } catch {
        return null; // 拿不到 crypto 就退化成"每次都计数"
    }
}

// 第 n 次锁定该锁多久（分钟）
function lockMinutesFor(lockCount, maxMinutes) {
    const step = LOCK_STEPS[Math.min(lockCount, LOCK_STEPS.length - 1)];
    return Math.min(step, maxMinutes);
}

async function readRecord(env, ip) {
    try {
        return await env.DOMAIN_KV.get(keyFor(ip), { type: 'json' });
    } catch (e) {
        // KV 故障时不能把人锁在门外
        console.error('读取登录失败记录出错:', e.message);
        return undefined; // undefined 表示读取失败，区别于 null（无记录）
    }
}

// 查询当前锁定状态，不产生写入
export async function checkLoginLock(env, ip, config) {
    const none = { locked: false, attempts: 0, remainingSeconds: 0, lockCount: 0 };
    if (!env.DOMAIN_KV) return none;

    const record = await readRecord(env, ip);
    if (!record) return none;

    const now = Date.now();
    if (record.lockedUntil && record.lockedUntil > now) {
        return {
            locked: true,
            attempts: record.attempts || 0,
            remainingSeconds: Math.ceil((record.lockedUntil - now) / 1000),
            lockCount: record.lockCount || 1,
        };
    }

    // 阶梯记忆也会衰减：很久没再犯的 IP 视为清白，下次仍从最短锁定开始
    const age = now - (record.updatedAt || 0);
    const lockCount = age > ESCALATION_MEMORY_HOURS * 3600 * 1000 ? 0 : (record.lockCount || 0);

    // 锁定已到期：解锁，失败计数归零，但保留 lockCount 让下次锁得更久
    if (record.lockedUntil) {
        return { locked: false, attempts: 0, remainingSeconds: 0, lockCount };
    }

    // 滑动窗口：太久之前的失败不再累计
    const stale = age > FAIL_WINDOW_MINUTES * 60 * 1000;
    return {
        locked: false,
        attempts: stale ? 0 : (record.attempts || 0),
        remainingSeconds: 0,
        lockCount,
        lastFingerprint: stale ? null : (record.lastFingerprint || null),
    };
}

// 记录一次失败，返回记录后的状态
// password 仅用于计算指纹以识别重复提交，不会被存储
export async function recordLoginFailure(env, ip, config, password) {
    const max = config.maxLoginAttempts;
    if (!env.DOMAIN_KV) {
        return { locked: false, attempts: 0, remainingSeconds: 0, remainingAttempts: max };
    }

    const current = await checkLoginLock(env, ip, config);

    // 已在锁定中，不叠加时长，避免无限延长
    if (current.locked) {
        return { ...current, remainingAttempts: 0 };
    }

    const fp = await fingerprint(password);
    // 同一个错误密码重复提交不累加计数，只刷新时间
    const isRepeat = fp !== null && current.lastFingerprint === fp;
    const attempts = isRepeat ? Math.max(1, current.attempts) : current.attempts + 1;

    const record = {
        attempts,
        updatedAt: Date.now(),
        lockCount: current.lockCount || 0,
        lastFingerprint: fp,
    };
    let remainingSeconds = 0;
    let lockMs = 0;

    if (attempts >= max) {
        const minutes = lockMinutesFor(record.lockCount, config.lockoutMinutes);
        lockMs = minutes * 60 * 1000;
        record.lockedUntil = Date.now() + lockMs;
        record.lockCount = (current.lockCount || 0) + 1;
        record.attempts = 0; // 锁定后计数归零，解锁后重新计
        remainingSeconds = Math.ceil(lockMs / 1000);
    }

    // TTL 要同时覆盖锁定本身和阶梯记忆，否则记录先没了，重复作案又从第一级开始
    const ttlSeconds = record.lockedUntil
        ? Math.ceil(lockMs / 1000) + ESCALATION_MEMORY_HOURS * 3600 + 60
        : FAIL_WINDOW_MINUTES * 60 + 60;
    try {
        await env.DOMAIN_KV.put(keyFor(ip), JSON.stringify(record), {
            expirationTtl: Math.max(MIN_KV_TTL, ttlSeconds),
        });
    } catch (e) {
        console.error('写入登录失败记录出错:', e.message);
    }

    return {
        locked: attempts >= max,
        attempts,
        remainingSeconds,
        remainingAttempts: Math.max(0, max - attempts),
        isRepeat,
    };
}

// 登录成功后清除记录
export async function clearLoginFailures(env, ip) {
    if (!env.DOMAIN_KV) return;
    try {
        await env.DOMAIN_KV.delete(keyFor(ip));
    } catch (e) {
        console.error('清除登录失败记录出错:', e.message);
    }
}

// 把剩余秒数说成人话
export function formatRemaining(seconds) {
    if (seconds >= 3600) {
        const h = Math.floor(seconds / 3600);
        const m = Math.ceil((seconds % 3600) / 60);
        return m > 0 ? `${h} 小时 ${m} 分钟` : `${h} 小时`;
    }
    if (seconds >= 60) return `${Math.ceil(seconds / 60)} 分钟`;
    return `${seconds} 秒`;
}
