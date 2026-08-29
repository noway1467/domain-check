// src/ratelimit.js — 登录失败次数限制
//
// 以 KV 记录每个 IP 的连续失败次数，达到上限后锁定一段时间。
// 成功登录立即清除记录。KV 的 expirationTtl 负责过期自动清理。

const KEY_PREFIX = 'login_fail:';
const MIN_KV_TTL = 60; // KV expirationTtl 最小值为 60 秒

// 取客户端真实 IP。CF-Connecting-IP 由 Cloudflare 注入，客户端无法伪造
export function getClientIP(request) {
    return request.headers.get('CF-Connecting-IP')
        || request.headers.get('X-Real-IP')
        || 'unknown';
}

function keyFor(ip) {
    return KEY_PREFIX + ip;
}

// 查询当前锁定状态，不产生写入
export async function checkLoginLock(env, ip, config) {
    if (!env.DOMAIN_KV) return { locked: false, attempts: 0, remainingSeconds: 0 };

    let record;
    try {
        record = await env.DOMAIN_KV.get(keyFor(ip), { type: 'json' });
    } catch (e) {
        // KV 故障时不能把人锁在门外，放行
        console.error('读取登录失败记录出错:', e.message);
        return { locked: false, attempts: 0, remainingSeconds: 0 };
    }
    if (!record) return { locked: false, attempts: 0, remainingSeconds: 0 };

    const now = Date.now();
    if (record.lockedUntil && record.lockedUntil > now) {
        return {
            locked: true,
            attempts: record.attempts || 0,
            remainingSeconds: Math.ceil((record.lockedUntil - now) / 1000),
        };
    }

    // 锁定已到期：视为解锁，计数从头开始
    if (record.lockedUntil && record.lockedUntil <= now) {
        return { locked: false, attempts: 0, remainingSeconds: 0 };
    }

    return { locked: false, attempts: record.attempts || 0, remainingSeconds: 0 };
}

// 记录一次失败，返回记录后的状态
export async function recordLoginFailure(env, ip, config) {
    if (!env.DOMAIN_KV) return { locked: false, attempts: 0, remainingSeconds: 0, remainingAttempts: config.maxLoginAttempts };

    const max = config.maxLoginAttempts;
    const lockMs = config.lockoutMinutes * 60 * 1000;
    const current = await checkLoginLock(env, ip, config);

    // 已在锁定中，不叠加时长，避免无限延长
    if (current.locked) {
        return { ...current, remainingAttempts: 0 };
    }

    const attempts = current.attempts + 1;
    const record = { attempts, updatedAt: Date.now() };
    let remainingSeconds = 0;

    if (attempts >= max) {
        record.lockedUntil = Date.now() + lockMs;
        remainingSeconds = Math.ceil(lockMs / 1000);
    }

    // TTL 覆盖到锁定结束之后，锁定期内记录不会先被清掉
    const ttl = Math.max(MIN_KV_TTL, Math.ceil(lockMs / 1000) + 60);
    try {
        await env.DOMAIN_KV.put(keyFor(ip), JSON.stringify(record), { expirationTtl: ttl });
    } catch (e) {
        console.error('写入登录失败记录出错:', e.message);
    }

    return {
        locked: attempts >= max,
        attempts,
        remainingSeconds,
        remainingAttempts: Math.max(0, max - attempts),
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
