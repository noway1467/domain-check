// 登录失败限流测试
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { handleLogin } from '../src/auth.js';

const PASSWORD = 'correct-horse';

// 内存版 KV 桩，模拟 expirationTtl
function mkKV() {
    const store = new Map();
    return {
        _store: store,
        async get(key, opt) {
            const entry = store.get(key);
            if (!entry) return null;
            if (entry.expiresAt && entry.expiresAt <= Date.now()) {
                store.delete(key);
                return null;
            }
            return opt?.type === 'json' ? JSON.parse(entry.value) : entry.value;
        },
        async put(key, value, opt) {
            store.set(key, {
                value,
                expiresAt: opt?.expirationTtl ? Date.now() + opt.expirationTtl * 1000 : null,
            });
        },
        async delete(key) { store.delete(key); },
        async list() { return { keys: [], cursor: undefined }; },
    };
}

const mkEnv = (kv, extra = {}) => ({ PASSWORD, DOMAIN_KV: kv, ...extra });

const post = (password, ip = '1.2.3.4') => new Request('https://example.com/login', {
    method: 'POST',
    headers: { 'CF-Connecting-IP': ip, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ password }),
});

const get = (ip = '1.2.3.4') => new Request('https://example.com/login', {
    method: 'GET',
    headers: { 'CF-Connecting-IP': ip },
});

// 模拟穷举：每次换一个不同的错密码
const guess = (i, ip = '1.2.3.4') => post('guess-' + i, ip);
async function bruteForce(env, times, ip = '1.2.3.4') {
    let resp;
    for (let i = 0; i < times; i++) resp = await handleLogin(guess(i, ip), env, '/admin');
    return resp;
}

test('correct password logs in and sets cookie', async () => {
    const env = mkEnv(mkKV());
    const resp = await handleLogin(post(PASSWORD), env, '/admin');
    assert.equal(resp.status, 302);
    assert.equal(resp.headers.get('Location'), '/admin');
    assert.match(resp.headers.get('Set-Cookie'), /^auth=/);
    assert.match(resp.headers.get('Set-Cookie'), /HttpOnly/);
});

test('distinct wrong passwords count down remaining attempts', async () => {
    const env = mkEnv(mkKV());
    for (let i = 1; i <= 4; i++) {
        const resp = await handleLogin(guess(i), env, '/admin');
        assert.equal(resp.status, 401, `第 ${i} 次应为 401`);
        const html = await resp.text();
        assert.ok(html.includes(`还可尝试 ${5 - i} 次`), `第 ${i} 次应提示剩余 ${5 - i} 次`);
        assert.ok(!html.includes('已暂时锁定'), `第 ${i} 次不应锁定`);
    }
});

test('fifth distinct failure locks the IP with 429', async () => {
    const env = mkEnv(mkKV());
    const resp = await bruteForce(env, 5);
    assert.equal(resp.status, 429);
    const html = await resp.text();
    assert.ok(html.includes('已暂时锁定'));
    assert.ok(html.includes('disabled'), '锁定时输入框与按钮应禁用');
});

test('first lockout is short (progressive), not the full hour', async () => {
    const env = mkEnv(mkKV()); // LOCKOUT_MINUTES 默认 60
    const resp = await bruteForce(env, 5);
    const html = await resp.text();
    assert.ok(html.includes('1 分钟'), `首次锁定应为 1 分钟，实际: ${html.match(/<b[^>]*>([^<]+)<\/b>/)?.[1]}`);
    assert.ok(!html.includes('1 小时'), '首次锁定不应直接锁一小时');
});

test('repeat lockouts escalate up to the configured cap', async () => {
    const env = mkEnv(mkKV());
    const realNow = Date.now;
    let offset = 0;
    Date.now = () => realNow() + offset;
    try {
        const seen = [];
        for (let round = 0; round < 4; round++) {
            const resp = await bruteForce(env, 5, '9.9.9.9');
            const html = await resp.text();
            seen.push(html.match(/<b[^>]*>([^<]+)<\/b>/)[1]);
            offset += 61 * 60 * 1000; // 跳过本轮锁定
        }
        assert.deepEqual(seen, ['1 分钟', '5 分钟', '15 分钟', '1 小时'],
            `阶梯应递增，实际: ${seen.join(' → ')}`);
    } finally {
        Date.now = realNow;
    }
});

test('same wrong password submitted repeatedly does not lock the user out', async () => {
    // 真人重复提交同一个记错的密码（或浏览器重发表单）不该被当成穷举
    const env = mkEnv(mkKV());
    let resp;
    for (let i = 0; i < 10; i++) resp = await handleLogin(post('my-typo'), env, '/admin');
    assert.equal(resp.status, 401, '重复同一个错密码不应锁定');
    const html = await resp.text();
    assert.ok(html.includes('还可尝试 4 次'), '重复同一个错密码只应计 1 次');
});

test('correct password is rejected while locked', async () => {
    const env = mkEnv(mkKV());
    await bruteForce(env, 5);
    const resp = await handleLogin(post(PASSWORD), env, '/admin');
    assert.equal(resp.status, 429, '锁定期内即使密码正确也不放行');
    assert.equal(resp.headers.get('Set-Cookie'), null, '锁定期内不得下发 cookie');
});

test('GET during lockout also shows locked page with countdown script', async () => {
    const env = mkEnv(mkKV());
    await bruteForce(env, 5);
    const resp = await handleLogin(get(), env, '/admin');
    assert.equal(resp.status, 429);
    const html = await resp.text();
    assert.ok(html.includes('已暂时锁定'));
    assert.ok(html.includes('lockCountdown'), '锁定页应带倒计时元素');
    assert.ok(html.includes('e.preventDefault()'), '锁定页应在前端拦住提交');
});

test('unlocked login page carries no countdown script', async () => {
    const env = mkEnv(mkKV());
    const html = await (await handleLogin(get(), env, '/admin')).text();
    assert.ok(!html.includes('lockCountdown'), '未锁定时不应注入倒计时脚本');
    // 只看表单控件上的属性，CSS 里的 :disabled 选择器不算
    assert.ok(!/<input[^>]*\sdisabled/.test(html), '未锁定时输入框不应禁用');
    assert.ok(!/<button[^>]*\sdisabled/.test(html), '未锁定时按钮不应禁用');
});

test('lockout is per-IP, other IPs unaffected', async () => {
    const env = mkEnv(mkKV());
    await bruteForce(env, 5, '1.1.1.1');
    const blocked = await handleLogin(post(PASSWORD, '1.1.1.1'), env, '/admin');
    assert.equal(blocked.status, 429);
    const other = await handleLogin(post(PASSWORD, '2.2.2.2'), env, '/admin');
    assert.equal(other.status, 302, '另一个 IP 应能正常登录');
});

test('successful login clears the failure counter', async () => {
    const env = mkEnv(mkKV());
    await bruteForce(env, 4);
    const good = await handleLogin(post(PASSWORD), env, '/admin');
    assert.equal(good.status, 302);
    const resp = await handleLogin(guess(99), env, '/admin');
    assert.equal(resp.status, 401);
    assert.ok((await resp.text()).includes('还可尝试 4 次'), '成功登录后计数应归零');
});

test('failures older than the sliding window do not accumulate', async () => {
    const env = mkEnv(mkKV());
    await bruteForce(env, 4);
    const realNow = Date.now;
    Date.now = () => realNow() + 16 * 60 * 1000; // 超过 15 分钟窗口
    try {
        const resp = await handleLogin(guess(50), env, '/admin');
        assert.equal(resp.status, 401, '旧失败过期后不应立刻锁定');
        assert.ok((await resp.text()).includes('还可尝试 4 次'), '计数应重新开始');
    } finally {
        Date.now = realNow;
    }
});

test('lock expires after the configured window', async () => {
    const env = mkEnv(mkKV(), { LOCKOUT_MINUTES: '1' });
    const resp = await bruteForce(env, 5);
    assert.equal(resp.status, 429);

    const realNow = Date.now;
    Date.now = () => realNow() + 61_000;
    try {
        const after = await handleLogin(post(PASSWORD), env, '/admin');
        assert.equal(after.status, 302, '锁定到期后应放行');
    } finally {
        Date.now = realNow;
    }
});

test('LOCKOUT_MINUTES caps the progressive steps', async () => {
    const env = mkEnv(mkKV(), { LOCKOUT_MINUTES: '2' });
    const resp = await bruteForce(env, 5);
    const html = await resp.text();
    assert.ok(html.includes('1 分钟'), '首步仍为 1 分钟');
    const realNow = Date.now;
    Date.now = () => realNow() + 3 * 60 * 1000;
    try {
        const second = await bruteForce(env, 5);
        const secondHtml = await second.text();
        assert.ok(secondHtml.includes('2 分钟'), `第二次应被 cap 到 2 分钟，实际: ${secondHtml.match(/<b[^>]*>([^<]+)<\/b>/)?.[1]}`);
    } finally {
        Date.now = realNow;
    }
});

test('custom MAX_LOGIN_ATTEMPTS is honoured', async () => {
    const env = mkEnv(mkKV(), { MAX_LOGIN_ATTEMPTS: '2' });
    const first = await handleLogin(guess(1), env, '/admin');
    assert.equal(first.status, 401);
    const second = await handleLogin(guess(2), env, '/admin');
    assert.equal(second.status, 429, '第 2 次即应锁定');
});

test('invalid MAX_LOGIN_ATTEMPTS falls back to default 5', async () => {
    const env = mkEnv(mkKV(), { MAX_LOGIN_ATTEMPTS: 'abc' });
    const resp = await bruteForce(env, 4);
    assert.equal(resp.status, 401, '非法配置不应导致 1 次就锁定');
    const fifth = await handleLogin(guess(5), env, '/admin');
    assert.equal(fifth.status, 429);
});

test('missing KV does not lock users out', async () => {
    const resp = await handleLogin(post(PASSWORD), { PASSWORD }, '/admin');
    assert.equal(resp.status, 302);
});

test('KV read failure fails open', async () => {
    const kv = mkKV();
    kv.get = async () => { throw new Error('KV down'); };
    const resp = await handleLogin(post(PASSWORD), mkEnv(kv), '/admin');
    assert.equal(resp.status, 302, 'KV 故障时应放行而非把人锁死');
});

test('being locked does not extend the lock window', async () => {
    const env = mkEnv(mkKV(), { LOCKOUT_MINUTES: '10' });
    await bruteForce(env, 5);
    const firstHtml = await (await handleLogin(guess(100), env, '/admin')).text();
    const first = firstHtml.match(/<b[^>]*>([^<]+)<\/b>/)[1];
    for (let i = 0; i < 3; i++) await handleLogin(guess(200 + i), env, '/admin');
    const laterHtml = await (await handleLogin(guess(300), env, '/admin')).text();
    const later = laterHtml.match(/<b[^>]*>([^<]+)<\/b>/)[1];
    assert.equal(first, later, `锁定时长不应被叠加 (${first} → ${later})`);
});

test('malformed body returns 400 without counting a failure', async () => {
    const env = mkEnv(mkKV());
    const bad = new Request('https://example.com/login', {
        method: 'POST',
        headers: { 'CF-Connecting-IP': '1.2.3.4', 'Content-Type': 'application/json' },
        body: '{"not":"form"}',
    });
    const resp = await handleLogin(bad, env, '/admin');
    assert.equal(resp.status, 400);
    const after = await handleLogin(guess(1), env, '/admin');
    assert.ok((await after.text()).includes('还可尝试 4 次'), '格式错误的请求不应计入失败');
});

test('missing CF-Connecting-IP still rate limits under "unknown"', async () => {
    const env = mkEnv(mkKV());
    let resp;
    for (let i = 0; i < 5; i++) {
        resp = await handleLogin(new Request('https://example.com/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: new URLSearchParams({ password: 'guess-' + i }),
        }), env, '/admin');
    }
    assert.equal(resp.status, 429, '拿不到 IP 时仍应限流，不能变成绕过口子');
});
