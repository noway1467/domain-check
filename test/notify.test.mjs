import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkDomainsScheduled } from '../src/cron.js';
import { buildExpiringInlineKeyboard, buildRenewalMessage, buildTestMessage } from '../src/notify.js';
import { getConfig, sendtgLongMessage, sendtgMessage, sendtgMessageDetailed } from '../src/utils.js';
import { captureSends, dateIn, domainAt, mkEnv, now } from './helpers.mjs';

const check = (env, options) => checkDomainsScheduled(env, { now, syncWhois: false, ...options });
const logKey = 'notify_log:' + dateIn(0);

test('汇总按到期日分组，转义所有外部文本且只显示允许的字段', async t => {
    const sent = captureSends(t);
    const env = mkEnv([
        domainAt('soon.com', 14, { system: 'A & B <Registrar>' }),
        domainAt('today.com', 0, { system: '' }),
        domainAt('past.com', -1, { system: 'Cloudflare https://admin.example.test/' }),
        domainAt('bad.com', 0, { expirationDate: 'not-a-date' }),
        domainAt('off.com', 1, { notifyEnabled: false }),
        domainAt('urgent.com', 7),
    ], { TG_WEBHOOK_SECRET: 'test-hook' });
    const result = await check(env);
    assert.equal(result.sent, true);
    assert.equal(result.skippedCount, 2);
    assert.equal(result.expiringDomains.length, 4);
    assert.equal(sent.length, 1);
    const { text, reply_markup, disable_web_page_preview } = sent[0].body;
    assert.match(text, /🚨 已过期.*past.com.*已过期 1 天.*🔴 紧急到期.*今天到期！.*7天.*🟡 即将到期.*14天/s);
    assert.match(text, /Cloudflare/);
    assert.match(text, /未填写/);
    assert.match(text, /A &amp; B &lt;Registrar&gt;/);
    assert.ok(text.includes(dateIn(14)));
    assert.doesNotMatch(text, /undefined|null|off.com|bad.com|https?:|private|<Registrar>/);
    assert.doesNotMatch(JSON.stringify(result), /registerAccount|systemURL/);
    assert.equal(disable_web_page_preview, true);
    assert.equal(reply_markup.inline_keyboard.length, 4);
    assert.deepEqual(reply_markup.inline_keyboard[0].map(button => button.callback_data), ['renew1y:past.com', 'mute:past.com']);
});

test('每日模式包含今天和过期窗口，支持自定义 DAYS 和非法值回落', async t => {
    const sent = captureSends(t);
    for (const [offset, shouldNotify] of [[-10, false], [-7, true], [-1, true], [0, true], [1, true],
        [15, true], [29, true], [30, true], [31, false], [365, false]]) {
        const result = await check(mkEnv([domainAt('t.com', offset)], { NOTIFY_MODE: 'daily' }));
        assert.equal(result.sent, shouldNotify, String(offset));
        if (shouldNotify) assert.equal(result.expiringDomains[0].daysRemaining, offset);
    }
    for (const [days, offset, expected] of [['60', 50, true], ['7', 10, false], ['abc', 5, true], ['-5', 5, true]]) {
        const env = mkEnv([domainAt('a.com', offset)], { DAYS: days, NOTIFY_MODE: 'daily' });
        assert.equal((await check(env)).sent, expected);
    }
    assert.ok(sent.every(call => !call.body.reply_markup));
    assert.equal(getConfig({ EXPIRED_NOTIFY_DAYS: '0' }).expiredNotifyDays, 0);
    for (const value of ['-1', '1.5', 'NaN', '']) assert.equal(getConfig({ EXPIRED_NOTIFY_DAYS: value }).expiredNotifyDays, 7);
    assert.equal((await check(mkEnv([domainAt('a.com', -1)], { EXPIRED_NOTIFY_DAYS: '0' }))).sent, false);
});

test('阶梯节点纳入阈值并按范围过滤，自定义节点去重', async t => {
    captureSends(t);
    assert.deepEqual(getConfig({}).notifySchedule, [30, 14, 7, 5, 3, 2, 1, 0, -1, -3, -7]);
    assert.deepEqual(getConfig({ DAYS: '9', EXPIRED_NOTIFY_DAYS: '2' }).notifySchedule, [9, 7, 5, 3, 2, 1, 0, -1]);
    const env = mkEnv([9, 8, 7, 6, -2, -3].map(n => domainAt('n' + n + '.com', n)), {
        DAYS: '9', NOTIFY_SCHEDULE: '8,8, 6,-2,invalid,,32,-10',
    });
    assert.deepEqual((await check(env)).expiringDomains.map(d => d.daysRemaining), [9, 8, 6, -2]);
});

test('相同天数同日去重，改期再发，强制检查包含过期已久的域名且仍尊重静音', async t => {
    const sent = captureSends(t);
    const env = mkEnv([domainAt('a.com', 1), domainAt('b.com', 7), domainAt('old.com', -50),
        domainAt('mute.com', 5, { notifyEnabled: false }), domainAt('later.com', 31)]);
    await check(env);
    assert.equal(env.DOMAIN_KV.writes[0].options.expirationTtl, 48 * 3600);
    assert.equal((await check(env)).sent, false);
    await env.DOMAIN_KV.put('domain:a.com', JSON.stringify(domainAt('a.com', 3)));
    assert.equal((await check(env)).expiringDomains.length, 1);
    assert.deepEqual(JSON.parse(await env.DOMAIN_KV.get(logKey)), { 'a.com': 3, 'b.com': 7 });
    assert.equal((await check(env, { force: true })).expiringDomains.length, 3);
    assert.equal(sent.length, 3);
    assert.match(sent.at(-1).body.text, /手动检查/);
});

test('空列表、缺少配置、Telegram 失败均不误写通知记录', async t => {
    const mock = t.mock.method(globalThis, 'fetch', async () => Response.json({ ok: false, description: '无效请求' }, { status: 400 }));
    const empty = await check(mkEnv());
    assert.deepEqual(empty, { ok: true, sent: false, error: null, todayYMD: dateIn(0), expiringDomains: [], renewedDomains: [], skippedCount: 0 });
    for (const config of [{ TGTOKEN: '' }, { TGID: '' }, {}]) {
        const env = mkEnv([domainAt('a.com', 5)], config);
        const result = await check(env);
        assert.equal(result.ok, false);
        assert.equal(result.sent, false);
        assert.ok(result.error);
        assert.equal(await env.DOMAIN_KV.get(logKey), null);
    }
    assert.equal(mock.mock.callCount(), 1);
});

test('Telegram 429 和 5xx 最多重试一次，返回详细结果并兼容布尔接口', async t => {
    const responses = [429, 200, 503, 502, 400, 200];
    const waits = [];
    const options = { sleep: async ms => waits.push(ms) };
    const mock = t.mock.method(globalThis, 'fetch', async () => {
        const status = responses.shift();
        if (status === 503) return new Response('gateway unavailable', { status });
        return Response.json({ ok: status === 200, parameters: { retry_after: 6 }, result: { message_id: 21 } }, { status });
    });
    assert.deepEqual(await sendtgMessageDetailed('test', '1', 'token', options), {
        ok: true, status: 200, error: null, skipped: false, messageId: 21,
    });
    assert.equal((await sendtgMessageDetailed('test', '1', 'token', options)).status, 502);
    assert.equal(await sendtgMessage('test', '1', 'token'), false);
    assert.equal(await sendtgMessage('test', '1', 'token'), true);
    assert.equal((await sendtgMessageDetailed('test', '', 'token')).skipped, true);
    assert.equal(mock.mock.callCount(), 6);
    assert.deepEqual(waits, [3000, 1000]);
});

test('长消息按行拆分，超长行保留实体、标签和 Unicode，只有末段带按钮', async t => {
    const sent = captureSends(t);
    const items = Array.from({ length: 6 }, (_, i) => domainAt(i + '.com', i));
    const keyboard = buildExpiringInlineKeyboard(items.slice(0, 5));
    assert.equal(keyboard.inline_keyboard.length, 5);
    assert.equal(buildExpiringInlineKeyboard(items), undefined);
    assert.equal(buildExpiringInlineKeyboard([]), undefined);
    assert.equal(buildExpiringInlineKeyboard([{ domain: 'a'.repeat(60) + '.com' }]), undefined);
    const long = '😀&amp;'.repeat(1000);
    const message = 'a'.repeat(3700) + '\n<code>' + long + '</code>\n结束';
    const result = await sendtgLongMessage(message, '1', 'token', { reply_markup: keyboard });
    assert.ok(result.ok);
    assert.equal(sent.length, 4);
    assert.ok(sent.every(call => call.body.text.length <= 3800));
    const fragments = sent.slice(1, -1).map(call => call.body.text);
    for (const fragment of fragments) assert.match(fragment, /^<code>(?:😀|&amp;)+<\/code>$/u);
    assert.equal(fragments.map(fragment => fragment.slice(6, -7)).join(''), long);
    assert.ok(sent.slice(0, -1).every(call => !call.body.reply_markup));
    assert.deepEqual(sent.at(-1).body.reply_markup, keyboard);
});

test('各渠道续费和两种测试消息均使用安全模板', () => {
    for (const source of ['manual', 'telegram', 'whois_auto']) {
        const text = buildRenewalMessage({ ...domainAt('a<.com', 5, { system: 'A&B' }), source,
            oldExpirationDate: dateIn(5), newExpirationDate: dateIn(365), duration: 1, unit: 'year' });
        assert.match(text, /a&lt;.com/);
        assert.match(text, /A&amp;B/);
        assert.doesNotMatch(text, /private|https?:|registerAccount|systemURL/);
    }
    for (const type of ['expiry', 'renewal']) assert.match(buildTestMessage(type, now), /测试消息/);
});
