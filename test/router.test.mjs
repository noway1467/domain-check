import assert from 'node:assert/strict';
import { test } from 'node:test';
import worker from '../src/index.js';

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
    for (const path of ['/api/domains', '/api/whois/example.com']) {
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
        headers: { Cookie: `auth=${encodeURIComponent(password)}` },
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
