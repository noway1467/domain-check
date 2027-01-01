import { normalizeDateYMD } from './utils.js';

const PREFIX = 'domain:';

async function getAllDomainKeys(env) {
    const keys = [];
    let cursor;
    do {
        const result = await env.DOMAIN_KV.list({ prefix: PREFIX, cursor });
        keys.push(...result.keys.map(key => key.name));
        cursor = result.cursor;
    } while (cursor);
    return keys;
}

function normalizeRecord(record) {
    const data = { ...record, notifyEnabled: record.notifyEnabled !== false };
    for (const field of ['registrationDate', 'expirationDate']) {
        if (data[field]) data[field] = normalizeDateYMD(data[field]) ?? data[field];
    }
    return data;
}

export async function getDomain(env, domain) {
    const record = await env.DOMAIN_KV.get(PREFIX + domain, { type: 'json' });
    if (record) return normalizeRecord(record);
    // 首次请求也可能来自 Bot 或单域名操作。
    const legacy = await env.DOMAIN_KV.get('DOMAIN_LIST', { type: 'json' });
    if (legacy?.length) return (await getDomainsFromKV(env)).find(item => item.domain === domain);
    return null;
}

export function saveDomain(env, record) {
    return env.DOMAIN_KV.put(PREFIX + record.domain, JSON.stringify(normalizeRecord(record)));
}

export function deleteDomain(env, domain) {
    return env.DOMAIN_KV.delete(PREFIX + domain);
}

export async function getDomainsFromKV(env) {
    if (!env.DOMAIN_KV) throw new Error('未配置 KV 命名空间 DOMAIN_KV');
    const keys = await getAllDomainKeys(env);
    const records = await Promise.all(keys.map(key => env.DOMAIN_KV.get(key, { type: 'json' })));
    const domains = records.filter(Boolean).map(normalizeRecord);
    const legacy = await env.DOMAIN_KV.get('DOMAIN_LIST', { type: 'json' });
    if (Array.isArray(legacy) && legacy.length) {
        // 迁移中断后只补写缺失的记录，保留已经编辑过的新数据。
        const existing = new Set(keys);
        const missing = legacy.filter(record => !existing.has(PREFIX + record.domain));
        await Promise.all(missing.map(record => saveDomain(env, record)));
        await env.DOMAIN_KV.delete('DOMAIN_LIST');
        domains.push(...missing.map(normalizeRecord));
    }
    return domains;
}

export async function setDomainsToKV(env, domains) {
    if (!env.DOMAIN_KV) throw new Error('未配置 KV 命名空间 DOMAIN_KV');
    const oldKeys = await getAllDomainKeys(env);
    const newKeys = new Set(domains.map(record => PREFIX + record.domain));
    await Promise.all(domains.map(record => saveDomain(env, record)));
    await env.DOMAIN_KV.delete('DOMAIN_LIST');
    await Promise.all(oldKeys.filter(key => !newKeys.has(key)).map(key => env.DOMAIN_KV.delete(key)));
}
