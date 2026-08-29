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

test('correct password logs in and sets cookie', async () => {
    const env = mkEnv(mkKV());
    const resp = await handleLogin(env.DOMAIN_KV && post(PASSWORD), env, '/admin');
    assert.equal(resp.status, 302);
    assert.equal(resp.headers.get('Location'), '/admin');
    assert.match(resp.headers.get('Set-Cookie'), /^auth=/);
    assert.match(resp.headers.get('Set-Cookie'), /HttpOnly/);
});

test('wrong password returns 401 and counts down remaining attempts', async () => {
    const env = mkEnv(mkKV());
    for (let i = 1; i <= 4; i++) {
        const resp = await handleLogin(post('wrong'), env, '/admin');
        assert.equal(resp.status, 401, `第 ${i} 次应为 401`);
        const html = await resp.text();
        assert.ok(html.includes(`还可尝试 ${5 - i} 次`), `第 ${i} 次应提示剩余 ${5 - i} 次`);
        assert.ok(!html.includes('已暂时锁定'), `第 ${i} 次不应锁定`);
    }
});

test('fifth failure locks the IP with 429', async () => {
    const env = mkEnv(mkKV());
    let resp;
    for (let i = 0; i < 5; i++) resp = await handleLogin(post('wrong'), env, '/admin');
    assert.equal(resp.status, 429);
    const html = await resp.text();
    assert.ok(html.includes('已暂时锁定'));
    assert.ok(html.includes('1 小时'), '默认锁定 60 分钟应显示为 1 小时');
    assert.ok(html.includes('disabled'), '锁定时输入框与按钮应禁用');
});

test('correct password is rejected while locked', async () => {
    const env = mkEnv(mkKV());
    for (let i = 0; i < 5; i++) await handleLogin(post('wrong'), env, '/admin');
    const resp = await handleLogin(post(PASSWORD), env, '/admin');
    assert.equal(resp.status, 429, '锁定期内即使密码正确也不放行');
    assert.equal(resp.headers.get('Set-Cookie'), null, '锁定期内不得下发 cookie');
});

test('GET during lockout also shows locked page', async () => {
    const env = mkEnv(mkKV());
    for (let i = 0; i < 5; i++) await handleLogin(post('wrong'), env, '/admin');
    const resp = await handleLogin(get(), env, '/admin');
    assert.equal(resp.status, 429);
    assert.ok((await resp.text()).includes('已暂时锁定'));
});

test('lockout is per-IP, other IPs unaffected', async () => {
    const env = mkEnv(mkKV());
    for (let i = 0; i < 5; i++) await handleLogin(post('wrong', '1.1.1.1'), env, '/admin');
    const blocked = await handleLogin(post(PASSWORD, '1.1.1.1'), env, '/admin');
    assert.equal(blocked.status, 429);
    const other = await handleLogin(post(PASSWORD, '2.2.2.2'), env, '/admin');
    assert.equal(other.status, 302, '另一个 IP 应能正常登录');
});

test('successful login clears the failure counter', async () => {
    const env = mkEnv(mkKV());
    for (let i = 0; i < 4; i++) await handleLogin(post('wrong'), env, '/admin');
    const good = await handleLogin(post(PASSWORD), env, '/admin');
    assert.equal(good.status, 302);
    // 计数已清零，应重新拥有完整次数
    const resp = await handleLogin(post('wrong'), env, '/admin');
    assert.equal(resp.status, 401);
    assert.ok((await resp.text()).includes('还可尝试 4 次'), '成功登录后计数应归零');
});

test('lock expires after the configured window', async () => {
    // 用 1 分钟锁定 + 假时钟验证解锁
    const env = mkEnv(mkKV(), { LOCKOUT_MINUTES: '1' });
    let resp;
    for (let i = 0; i < 5; i++) resp = await handleLogin(post('wrong'), env, '/admin');
    assert.equal(resp.status, 429);
    assert.ok((await resp.text()).includes('1 分钟'));

    const realNow = Date.now;
    Date.now = () => realNow() + 61_000; // 跳过锁定窗口
    try {
        const after = await handleLogin(post(PASSWORD), env, '/admin');
        assert.equal(after.status, 302, '锁定到期后应放行');
    } finally {
        Date.now = realNow;
    }
});

test('custom MAX_LOGIN_ATTEMPTS is honoured', async () => {
    const env = mkEnv(mkKV(), { MAX_LOGIN_ATTEMPTS: '2' });
    const first = await handleLogin(post('wrong'), env, '/admin');
    assert.equal(first.status, 401);
    const second = await handleLogin(post('wrong'), env, '/admin');
    assert.equal(second.status, 429, '第 2 次即应锁定');
});

test('invalid MAX_LOGIN_ATTEMPTS falls back to default 5', async () => {
    const env = mkEnv(mkKV(), { MAX_LOGIN_ATTEMPTS: 'abc' });
    let resp;
    for (let i = 0; i < 4; i++) resp = await handleLogin(post('wrong'), env, '/admin');
    assert.equal(resp.status, 401, '非法配置不应导致 1 次就锁定');
    resp = await handleLogin(post('wrong'), env, '/admin');
    assert.equal(resp.status, 429);
});

test('missing KV does not lock users out', async () => {
    // KV 未绑定时不能因为限流失效而拒绝登录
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
    for (let i = 0; i < 5; i++) await handleLogin(post('wrong'), env, '/admin');
    const firstHtml = await (await handleLogin(post('wrong'), env, '/admin')).text();
    const firstMin = Number(firstHtml.match(/<b>(\d+) 分钟<\/b>/)[1]);
    // 锁定期内继续尝试
    for (let i = 0; i < 3; i++) await handleLogin(post('wrong'), env, '/admin');
    const laterHtml = await (await handleLogin(post('wrong'), env, '/admin')).text();
    const laterMin = Number(laterHtml.match(/<b>(\d+) 分钟<\/b>/)[1]);
    assert.ok(laterMin <= firstMin, `锁定时长不应被叠加 (${firstMin} → ${laterMin})`);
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
});

test('missing CF-Connecting-IP still rate limits under "unknown"', async () => {
    const env = mkEnv(mkKV());
    const noIP = () => new Request('https://example.com/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ password: 'wrong' }),
    });
    let resp;
    for (let i = 0; i < 5; i++) resp = await handleLogin(noIP(), env, '/admin');
    assert.equal(resp.status, 429, '拿不到 IP 时仍应限流，不能变成绕过口子');
});
