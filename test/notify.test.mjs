// 到期通知内容测试：天数边界 + 不泄露隐私
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkDomainsScheduled } from '../src/cron.js';

const DAY = 86400000;
const today = new Date();
const todayUTC = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
const dateIn = (n) => new Date(todayUTC + n * DAY).toISOString().slice(0, 10);

function mkKV(domains) {
    const store = new Map(domains.map(d => ['domain:' + d.domain, d]));
    return {
        list: async () => ({ keys: [...store.keys()].map(name => ({ name })), cursor: undefined }),
        get: async (key) => store.get(key) ?? null,
        put: async () => {},
        delete: async () => {},
    };
}

// 捕获发往 Telegram 的消息
function captureSends() {
    const sent = [];
    globalThis.fetch = async (url, opt) => {
        sent.push({ url, body: JSON.parse(opt.body) });
        return { ok: true, status: 200, text: async () => '{"ok":true}' };
    };
    return sent;
}

const mkEnv = (domains, extra = {}) => ({
    TGID: '123', TGTOKEN: 'abc', DOMAIN_KV: mkKV(domains), ...extra,
});

const domainAt = (name, offset, extra = {}) => ({
    domain: name,
    expirationDate: dateIn(offset),
    registrationDate: dateIn(-365),
    system: 'Cloudflare',
    systemURL: 'https://dash.cloudflare.com/abc123/secret-account',
    registerAccount: 'private-user@example.com',
    ...extra,
});

test('notification omits register account and registrar URL', async () => {
    const sent = captureSends();
    await checkDomainsScheduled(mkEnv([domainAt('a.com', 10)]));
    assert.equal(sent.length, 1);
    const text = sent[0].body.text;

    assert.ok(!text.includes('private-user@example.com'), '不应泄露注册账号');
    assert.ok(!text.includes('secret-account'), '不应泄露注册商后台地址');
    assert.ok(!text.includes('https://'), '消息里不应带任何链接');
    // 该有的信息仍在
    assert.ok(text.includes('a.com'), '应包含域名');
    assert.ok(text.includes('10天'), '应包含剩余天数');
    assert.ok(text.includes(dateIn(10)), '应包含到期日期');
    assert.ok(text.includes('Cloudflare'), '应包含注册商名称');
});

test('missing registrar shows placeholder, never undefined', async () => {
    const sent = captureSends();
    await checkDomainsScheduled(mkEnv([
        domainAt('b.com', 5, { system: '', systemURL: '', registerAccount: '' }),
    ]));
    const text = sent[0].body.text;
    assert.ok(!text.includes('undefined'), '不应出现 undefined');
    assert.ok(!text.includes('null'), '不应出现 null');
    assert.ok(text.includes('未填写'), '注册商为空时应显示占位文字');
});

test('HTML special characters are escaped', async () => {
    const sent = captureSends();
    await checkDomainsScheduled(mkEnv([
        domainAt('c.com', 3, { system: 'A & B <Registrar>' }),
    ]));
    const text = sent[0].body.text;
    assert.ok(text.includes('A &amp; B &lt;Registrar&gt;'), 'HTML 特殊字符应转义');
    // 转义后不应残留裸的 < >，否则 Telegram 会 400
    const withoutTags = text.replace(/<\/?(b|code|i|a)[^>]*>/g, '');
    assert.ok(!/[<>]/.test(withoutTags), `转义后不应残留裸标签: ${withoutTags}`);
});

test('day boundaries: only 0 < days <= DAYS notify', async () => {
    const cases = [
        [-10, false], [-1, false], [0, false],
        [1, true], [15, true], [29, true], [30, true],
        [31, false], [365, false],
    ];
    for (const [offset, shouldNotify] of cases) {
        const sent = captureSends();
        await checkDomainsScheduled(mkEnv([domainAt('t.com', offset)]));
        assert.equal(sent.length, shouldNotify ? 1 : 0,
            `${offset} 天应${shouldNotify ? '' : '不'}通知`);
        if (shouldNotify) {
            assert.ok(sent[0].body.text.includes(`<b>${offset}天</b>`),
                `${offset} 天的消息天数应正确`);
        }
    }
});

test('DAYS honours custom value and falls back when invalid', async () => {
    let sent = captureSends();
    await checkDomainsScheduled(mkEnv([domainAt('a.com', 50)], { DAYS: '60' }));
    assert.equal(sent.length, 1, 'DAYS=60 时 50 天应通知');

    sent = captureSends();
    await checkDomainsScheduled(mkEnv([domainAt('a.com', 10)], { DAYS: '7' }));
    assert.equal(sent.length, 0, 'DAYS=7 时 10 天不应通知');

    // 非法值曾导致 NaN，使所有比较恒为 false，通知静默停止
    sent = captureSends();
    await checkDomainsScheduled(mkEnv([domainAt('a.com', 5)], { DAYS: 'abc' }));
    assert.equal(sent.length, 1, 'DAYS 非法时应回落默认值而非停止通知');

    sent = captureSends();
    await checkDomainsScheduled(mkEnv([domainAt('a.com', 5)], { DAYS: '-5' }));
    assert.equal(sent.length, 1, 'DAYS 为负数时应回落默认值');
});

test('invalid date on one domain does not stop the batch', async () => {
    const sent = captureSends();
    await checkDomainsScheduled(mkEnv([
        { domain: 'bad.com', expirationDate: 'not-a-date' },
        domainAt('good.com', 5),
    ]));
    assert.equal(sent.length, 1);
    assert.ok(sent[0].body.text.includes('good.com'));
});

test('nothing is sent when TG is only half configured', async () => {
    let sent = captureSends();
    await checkDomainsScheduled({ TGTOKEN: 'abc', DOMAIN_KV: mkKV([domainAt('a.com', 5)]) });
    assert.equal(sent.length, 0, '只有 TGTOKEN 时不应发送');

    sent = captureSends();
    await checkDomainsScheduled({ TGID: '123', DOMAIN_KV: mkKV([domainAt('a.com', 5)]) });
    assert.equal(sent.length, 0, '只有 TGID 时不应发送');
});

test('empty KV is handled safely', async () => {
    const sent = captureSends();
    const res = await checkDomainsScheduled(mkEnv([]));
    assert.equal(sent.length, 0);
    assert.ok(Array.isArray(res));
});
