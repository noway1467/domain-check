import assert from 'node:assert/strict';
import { test } from 'node:test';
import { getDomainsFromKV } from '../src/api/domains.js';
import { extractRDAPData, extractWhoisData, syncDomainsWhois } from '../src/api/whois.js';
import { checkDomainsScheduled } from '../src/cron.js';
import { addDurationToYMD, calcDaysRemaining, getBeijingTodayUTC, getBeijingTodayYMD, isPrimaryDomain, normalizeDateYMD } from '../src/utils.js';
import { api, captureSends, dateIn, domainAt, mkEnv, now } from './helpers.mjs';

const path = '/api/domains';
const lookupResponse = (expiry = '2028-02-29') => new Response([
    'Creation Date: 2020-04-01T00:00:00Z', 'Updated Date: 2025-01-02T12:00:00Z',
    'Registry Expiry Date: ' + expiry + 'T18:20:50Z', 'Registrar: A & B, Inc.', 'Registrar URL: https://admin.example.test/',
].join('\r\n'));

test('北京时间零点切换日历日，ISO 日期、非法日期与月末截断', () => {
    assert.equal(getBeijingTodayYMD(new Date(now.getTime() - 1)), '2026-10-08');
    assert.equal(getBeijingTodayYMD(now), '2026-10-09');
    assert.equal(getBeijingTodayUTC(now), Date.parse('2026-10-09'));
    assert.equal(calcDaysRemaining('2026-10-09T18:20:50Z', now), 0);
    assert.equal(calcDaysRemaining('2026-10-08', now), -1);
    assert.equal(normalizeDateYMD('2026-10-09T18:20:50+08:00'), '2026-10-09');
    for (const value of [null, '', 'invalid', '2026-02-29', '2026-01-30T88:00:00Z', '2024-13-01']) {
        assert.equal(normalizeDateYMD(value), null);
        assert.equal(calcDaysRemaining(value, now), null);
    }
    assert.equal(addDurationToYMD('2026-01-31', 1, 'month'), '2026-02-28');
    assert.equal(addDurationToYMD('2028-02-29', 1, 'year'), '2029-02-28');
    assert.equal(addDurationToYMD('2027-12-31', 2, 'month'), '2028-02-29');
});

test('一级域名识别区分多段公共后缀、子域和普通后缀', () => {
    for (const suffix of ['com.cn', 'co.uk', 'com.hk', 'com.tw', 'co.jp', 'co.nz', 'com.au', 'eu.org', 'co.in', 'com.tr']) {
        assert.ok(isPrimaryDomain('example.' + suffix.toUpperCase()));
        assert.ok(!isPrimaryDomain('sub.example.' + suffix));
        assert.ok(!isPrimaryDomain(suffix));
    }
    assert.ok(isPrimaryDomain('test.com'));
    assert.ok(!isPrimaryDomain('sub.test.com'));
});

test('旧 DOMAIN_LIST 自动迁移，保留静音和既有记录，旧字段缺省启用', async () => {
    const env = mkEnv([domainAt('one.com', 1, { notifyEnabled: false })]);
    const legacy = [domainAt('one.com', 2), domainAt('two.com', 0)];
    await env.DOMAIN_KV.put('DOMAIN_LIST', JSON.stringify(legacy));
    const records = await getDomainsFromKV(env);
    assert.deepEqual(records.map(d => d.notifyEnabled), [false, true]);
    assert.equal(records[0].expirationDate, dateIn(1));
    assert.equal(await env.DOMAIN_KV.get('DOMAIN_LIST'), null);
    assert.deepEqual(await getDomainsFromKV(env), records);
});

test('改名冲突返回 409，写入失败保留原域名，成功时先写新键再删旧键', async () => {
    const env = mkEnv([domainAt('old.com', 7, { notifyEnabled: false }), domainAt('exists.com', 1)]);
    const data = { originalDomain: 'old.com', domain: 'exists.com' };
    assert.equal((await api(env, path, data)).status, 409);
    assert.equal(env.DOMAIN_KV.writes.length, 0);
    data.domain = 'new.com';
    const put = env.DOMAIN_KV.put;
    env.DOMAIN_KV.put = async () => { throw new Error('写入失败'); };
    assert.equal((await api(env, path, data)).status, 500);
    assert.ok(await env.DOMAIN_KV.get('domain:old.com'));
    env.DOMAIN_KV.put = put;
    assert.equal((await api(env, path, data)).status, 200);
    assert.deepEqual(env.DOMAIN_KV.writes, [{ key: 'domain:new.com', options: undefined }, { deleted: 'domain:old.com' }]);
    const updated = JSON.parse(await env.DOMAIN_KV.get('domain:new.com'));
    assert.equal(updated.notifyEnabled, false);
    assert.equal(updated.expirationDate, dateIn(7));
});

test('手动续费严格校验正整数和单位，支持上限、静默续费和通知失败反馈', async t => {
    const env = mkEnv([domainAt('abc.com', 0, { expirationDate: '2026-01-31' })]);
    const sent = captureSends(t);
    const patch = (duration, unit = 'month', notify = true) => api(env, path, { domain: 'abc.com', duration, unit, notify }, 'PATCH');
    for (const duration of ['NaN', NaN, -1, 0, 1.1, 101, '2x', '1', true, null]) {
        assert.equal((await patch(duration)).status, 400);
    }
    assert.equal((await patch(1, 'day')).status, 400);
    assert.equal(env.DOMAIN_KV.writes.length, 0);
    const result = await (await patch(1)).json();
    assert.deepEqual(result, { success: true, domain: 'abc.com', oldExpirationDate: '2026-01-31', newExpirationDate: '2026-02-28',
        renewedDuration: 1, renewedUnit: 'month', notified: true, notifyError: null });
    assert.match(sent[0].body.text, /手动续费.*2026-01-31 → 2026-02-28/s);
    assert.doesNotMatch(sent[0].body.text, /http|private/);
    assert.equal((await (await patch(100, 'year', false)).json()).notified, false);
    assert.equal(sent.length, 1);
    env.TGTOKEN = '';
    const failed = await (await patch(1)).json();
    assert.ok(failed.success && failed.notifyError && !failed.notified);
    assert.equal(JSON.parse(await env.DOMAIN_KV.get('domain:abc.com')).expirationDate, '2126-03-28');
});

test('WHOIS 与 RDAP 规范化三个日期，保留带空格和逗号的注册商名称', async () => {
    const whois = extractWhoisData(await lookupResponse().text());
    assert.equal(whois.registrar, 'A & B, Inc.');
    const rdap = extractRDAPData({ events: [
        { eventAction: 'registration', eventDate: '2020-04-01T12:00:00Z' },
        { eventAction: 'last changed', eventDate: '2025-01-02T00:00:00Z' },
        { eventAction: 'expiration', eventDate: '2028-02-29T18:30:00Z' },
    ] }, 'example.com');
    for (const record of [whois, rdap]) {
        assert.deepEqual([record.creationDate, record.updatedDate, record.expiryDate], ['2020-04-01', '2025-01-02', '2028-02-29']);
    }
});

test('Cron 最多刷新五个启用提醒的临期一级域名，个别失败继续，续费后重算天数', async t => {
    const env = mkEnv([domainAt('mute.com', 5, { notifyEnabled: false }), domainAt('later.com', 365),
        domainAt('a.b.com', 1), domainAt('bad.com', 0), domainAt('first.com.cn', 3, { system: '', registrationDate: '' }),
        ...Array.from({ length: 4 }, (_, i) => domainAt(i + '.org', 7))]);
    const lookups = [];
    const sent = captureSends(t, url => {
        lookups.push(url);
        if (url.includes('bad.com')) throw new Error('服务超时');
        return lookupResponse(url.includes('first.com.cn') ? '2028-02-29' : dateIn(7));
    });
    const result = await checkDomainsScheduled(env, { now });
    assert.ok(result.ok);
    assert.equal(lookups.length, 6);
    assert.equal(lookups.filter(url => url.includes('ip.sb')).length, 5);
    assert.equal(result.renewedDomains.length, 1);
    assert.equal(result.expiringDomains.length, 6);
    const updated = JSON.parse(await env.DOMAIN_KV.get('domain:first.com.cn'));
    assert.equal(updated.registrationDate, '2020-04-01');
    assert.equal(updated.expirationDate, '2028-02-29');
    assert.equal(updated.system, 'A & B, Inc.');
    assert.equal(sent.length, 2);
    assert.match(sent[0].body.text, /WHOIS 自动检测到续费.*A &amp; B, Inc./s);
    assert.doesNotMatch(sent[0].body.text, /private|https?:/);
    assert.doesNotMatch(sent[1].body.text, /first.com.cn|mute.com/);
});

test('单域名与批量 WHOIS 同步限制十个，支持关闭通知，拒绝回退到较早日期', async t => {
    const env = mkEnv(Array.from({ length: 12 }, (_, i) => domainAt(i + '.net', 7)));
    const sent = captureSends(t, url => lookupResponse(url.endsWith('/1.net') ? '2020-01-01' : '2028-02-29'));
    const sync = body => api(env, '/api/whois/sync', body);
    assert.equal((await sync({ domain: 'sub.test.com' })).status, 400);
    assert.equal((await sync({ scope: 'wrong' })).status, 400);
    const single = await (await sync({ domain: '0.net' })).json();
    assert.equal(single.updated, 1);
    const all = await (await sync({ scope: 'all', maxCount: 500, notifyOnRenewed: false })).json();
    assert.equal(all.checked, 10);
    assert.equal(all.updated, 8);
    assert.equal(sent.length, 1);
    assert.equal(JSON.parse(await env.DOMAIN_KV.get('domain:1.net')).expirationDate, dateIn(7));
    assert.equal((await syncDomainsWhois(env, { now, scope: 'expiring' })).checked, 3);
});

test('新增一级域名可回退 RDAP 填充日期，保存提醒开关', async t => {
    const env = mkEnv();
    captureSends(t, url => url.includes('ip.sb') ? new Response('无数据') : Response.json({
        events: [{ eventAction: 'expiration', eventDate: '2028-07-09T09:20:50Z' }],
    }));
    assert.equal((await api(env, path, { domain: 'foo.eu.org', notifyEnabled: false })).status, 200);
    const [record] = await getDomainsFromKV(env);
    assert.equal(record.expirationDate, '2028-07-09');
    assert.equal(record.notifyEnabled, false);
});
