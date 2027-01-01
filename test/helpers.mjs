import { createAuthToken } from '../src/auth.js';
import worker from '../src/index.js';
import { getBeijingTodayUTC } from '../src/utils.js';

export const now = new Date('2026-10-08T16:00:00Z');
export const dateIn = (days, date = now) => new Date(getBeijingTodayUTC(date) + days * 86400000).toISOString().slice(0, 10);

export function domainAt(domain, offset, fields = {}) {
    return {
        domain, expirationDate: dateIn(offset), registrationDate: dateIn(-365), system: 'Cloudflare',
        systemURL: 'https://admin.example.test/private', registerAccount: 'private-user@example.test', ...fields,
    };
}

export function mkEnv(domains = [], extra = {}) {
    const store = new Map(domains.map(item => ['domain:' + item.domain, JSON.stringify(item)]));
    const writes = [];
    const DOMAIN_KV = {
        writes,
        async list({ prefix }) {
            const keys = [...store.keys()].filter(key => key.startsWith(prefix)).map(name => ({ name }));
            return { keys };
        },
        async get(key, options) {
            const value = store.get(key) ?? null;
            return options?.type === 'json' ? JSON.parse(value) : value;
        },
        async put(key, value, options) {
            writes.push({ key, options });
            store.set(key, value);
        },
        async delete(key) {
            writes.push({ deleted: key });
            store.delete(key);
        },
    };
    return { PASSWORD: 'test-password', TGID: '123', TGTOKEN: 'test-token', DOMAIN_KV, ...extra };
}

export function captureSends(t, lookup) {
    const sent = [];
    t.mock.method(globalThis, 'fetch', async (url, options) => {
        if (!url.startsWith('https://api.telegram.org/')) {
            if (!lookup) throw new Error('意外的外部请求');
            return lookup(url);
        }
        sent.push({ method: url.split('/').at(-1), body: JSON.parse(options.body) });
        return Response.json({ ok: true, result: { message_id: 12 } });
    });
    return sent;
}

export async function api(env, path, body, method = 'POST') {
    const cookie = 'auth=' + await createAuthToken(env.PASSWORD);
    return worker.fetch(new Request('https://example.test' + path, {
        method, headers: { cookie, 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    }), env, {});
}
