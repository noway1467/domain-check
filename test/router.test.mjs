import assert from 'node:assert/strict';
import { test } from 'node:test';
import worker from '../src/index.js';
import { createAuthToken, verifyAuthToken } from '../src/auth.js';
import { api, captureSends, mkEnv } from './helpers.mjs';

const password = 'test-password';
const env = {
    PASSWORD: password,
    DOMAIN_KV: {
        async list() { return { keys: [], cursor: '' }; },
    },
};

async function request(path, options = {}) {
    return worker.fetch(new Request(`https://example.test${path}`, options), env, {
        waitUntil() {},
    });
}

test('unprotected routes never expose domain data', async () => {
    for (const path of ['/api/domains', '/api/whois/example.com', '/api/notify/test', '/api/notify/check',
        '/api/whois/sync', '/api/telegram/webhook-setup']) {
        const response = await request(path);
        assert.equal(response.status, 302);
        assert.equal(new URL(response.headers.get('location'), 'https://example.test').pathname, '/login');
    }

    for (const path of ['/api/config', '/cron']) {
        const response = await request(path);
        assert.notEqual(response.status, 200);
        assert.doesNotMatch(await response.text(), /domain|域名/i);
    }
});

test('root redirects to protected admin page', async () => {
    const response = await request('/');
    assert.equal(response.status, 302);
    assert.equal(response.headers.get('location'), 'https://example.test/admin');
});

test('authenticated admin page is the only HTML data entry point', async () => {
    const response = await request('/admin', {
        headers: { Cookie: `auth=${await createAuthToken(password)}` },
    });
    assert.equal(response.status, 200);
    assert.match(await response.text(), /domainList/);
});

test('malformed auth cookie is rejected', async () => {
    const response = await request('/admin', {
        headers: { Cookie: 'auth=%E0%A4%A' },
    });
    assert.equal(response.status, 302);
    assert.equal(new URL(response.headers.get('location'), 'https://example.test').pathname, '/login');
});

test('签名令牌七天有效，明文、伪造、过期和修改密码后的凭证均失效', async () => {
    const token = await createAuthToken(password);
    assert.match(token, /^v1\.\d+\.[0-9a-f]{64}$/);
    assert.ok(Math.abs(Number(token.split('.')[1]) - Date.now() / 1000 - 604800) < 2);
    assert.ok(await verifyAuthToken(token, password));
    assert.equal(await verifyAuthToken(token, 'other'), false);
    const tampered = token.slice(0, -1) + (token.endsWith('1') ? '0' : '1');
    for (const value of [password, tampered, token.replace('v1.', 'v1.1'), await createAuthToken(password, -1)]) {
        assert.equal((await request('/admin', { headers: { Cookie: 'auth=' + value } })).status, 302);
    }
});

test('登录和退出根据协议设置 Secure，Cookie 可访问管理页且不包含明文密码', async () => {
    for (const protocol of ['http', 'https']) {
        const base = protocol + '://example.test';
        const config = mkEnv();
        const login = await worker.fetch(new Request(base + '/login', {
            method: 'POST', body: new URLSearchParams({ password }),
        }), config);
        const cookie = login.headers.get('set-cookie');
        assert.match(cookie, /^auth=v1\..*Max-Age=604800.*HttpOnly.*SameSite=Lax/);
        assert.ok(!cookie.includes(password));
        assert.equal(cookie.includes('Secure'), protocol === 'https');
        const admin = await worker.fetch(new Request(base + '/admin', { headers: { cookie } }), config);
        assert.equal(admin.status, 200);
        const logout = await worker.fetch(new Request(base + '/logout'), config);
        assert.match(logout.headers.get('set-cookie'), /^auth=; Max-Age=0/);
        assert.equal(logout.headers.get('set-cookie').includes('Secure'), protocol === 'https');
    }
});

test('管理页按白名单注入客户端配置', async () => {
    const config = mkEnv([], { DAYS: '16', TG_WEBHOOK_SECRET: 'hook-secret-for-test' });
    const page = await (await api(config, '/admin', undefined, 'GET')).text();
    const json = page.match(/window\.__APP_CONFIG__ = (.*?);<\/script>/)[1];
    assert.deepEqual(JSON.parse(json), { days: 16, tgConfigured: true, webhookConfigured: true });
    for (const value of [config.PASSWORD, config.TGTOKEN, config.TG_WEBHOOK_SECRET]) assert.ok(!page.includes(value));
});

test('管理通知接口支持两种测试、缺少配置、手动检查和请求错误', async t => {
    const sent = captureSends(t);
    const config = mkEnv([{ domain: 'old.com', expirationDate: '2000-01-01' }]);
    for (const type of ['expiry', 'renewal']) {
        const result = await (await api(config, '/api/notify/test', { type })).json();
        assert.deepEqual(result, { success: true, ok: true, error: null, configured: true });
        assert.match(sent.at(-1).body.text, /测试消息/);
    }
    const result = await (await api(config, '/api/notify/check', { syncWhois: false })).json();
    assert.equal(result.sent, true);
    assert.equal(sent.length, 3);
    assert.equal((await api(config, '/api/notify/test', { type: 'other' })).status, 400);
    assert.equal((await api(config, '/api/notify/check', [])).status, 400);
    assert.equal((await api(config, '/api/whois/sync', undefined, 'GET')).status, 405);
    const missing = await (await api(mkEnv([], { TGID: '' }), '/api/notify/test', {})).json();
    assert.equal(missing.configured, false);
    assert.equal(missing.ok, false);
});
