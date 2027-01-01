import { test } from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/index.js';
import { api, captureSends, dateIn, domainAt, mkEnv } from './helpers.mjs';

const secret = 'test-hook';
const createEnv = () => mkEnv([domainAt('abc.com', 0, { expirationDate: '2026-01-31', system: '<A & B>' })], {
    TG_WEBHOOK_SECRET: secret,
});
const message = (text, id = 123) => ({ message: { text, chat: { id } } });
const callback = (data, id = 123) => ({ callback_query: { id: 'cb', message: { chat: { id } }, data } });
const post = (env, update, token = secret) => worker.fetch(new Request('https://example.test/telegram/webhook', {
    method: 'POST', headers: { 'X-Telegram-Bot-Api-Secret-Token': token }, body: JSON.stringify(update),
}), env);
const read = async env => JSON.parse(await env.DOMAIN_KV.get('domain:abc.com'));

test('Webhook 注册校验所需配置，并使用当前 origin 与 secret_token', async t => {
    const sent = captureSends(t);
    const setup = env => api(env, '/api/telegram/webhook-setup');
    assert.equal((await setup(mkEnv())).status, 400);
    assert.equal((await setup({ ...createEnv(), TGTOKEN: '' })).status, 400);
    const response = await setup(createEnv());
    assert.equal(response.status, 200);
    assert.ok(!(await response.text()).includes(secret));
    assert.equal(sent.length, 1);
    assert.equal(sent[0].method, 'setWebhook');
    assert.equal(sent[0].body.url, 'https://example.test/telegram/webhook');
    assert.equal(sent[0].body.secret_token, secret);
});

test('未配置、密钥错误和其他会话的命令或按钮均无法修改数据', async t => {
    const env = createEnv();
    const sent = captureSends(t);
    assert.equal((await post(mkEnv(), {})).status, 404);
    for (const token of ['', 'different']) assert.equal((await post(env, message('/list'), token)).status, 403);
    for (const update of [message('/renew abc.com', 321), callback('renew1y:abc.com', 321), { callback_query: {} }]) {
        assert.equal((await post(env, update)).status, 200);
    }
    assert.equal(sent.length, 0);
    assert.equal(env.DOMAIN_KV.writes.length, 0);
});

test('Bot 帮助、列表、临期查询和手动检查只回复允许的信息', async t => {
    const env = createEnv();
    const sent = captureSends(t);
    await env.DOMAIN_KV.put('domain:abc.com', JSON.stringify(domainAt('abc.com', 0, { expirationDate: '2000-01-01' })));
    await env.DOMAIN_KV.put('domain:sub.test.com', JSON.stringify(domainAt('sub.test.com', 0, {
        expirationDate: dateIn(0, new Date()), system: 'A & B <代理>',
    })));
    for (const command of ['/start', '/help', '/list@my_bot', '/expiring', '/check']) {
        assert.equal((await post(env, message(command))).status, 200);
    }
    assert.equal(sent.length, 5);
    assert.match(sent[0].body.text, /\/renew/);
    assert.match(sent[1].body.text, /\/mute/);
    assert.match(sent[2].body.text, /abc.com/);
    assert.match(sent[3].body.text, /A &amp; B &lt;代理&gt;/);
    assert.match(sent[4].body.text, /手动检查/);
    assert.doesNotMatch(JSON.stringify(sent), /https?:|private|registerAccount|systemURL/);
});

test('Bot 命令支持月末续费、默认一年、静音与恢复，重复更新只续费一次', async t => {
    const env = createEnv();
    const sent = captureSends(t);
    await post(env, message('/renew abc.com 1.5y'));
    assert.equal((await read(env)).expirationDate, '2026-01-31');
    const update = { update_id: 23, ...message('/renew abc.com 6m') };
    await post(env, update);
    await post(env, update);
    assert.equal((await read(env)).expirationDate, '2026-07-31');
    await post(env, message('/renew abc.com'));
    assert.equal((await read(env)).expirationDate, '2027-07-31');
    assert.match(sent.at(-1).body.text, /TG 快捷续费.*&lt;A &amp; B&gt;/s);
    await post(env, message('/mute abc.com'));
    assert.equal((await read(env)).notifyEnabled, false);
    await post(env, message('/unmute abc.com'));
    assert.equal((await read(env)).notifyEnabled, true);
    assert.doesNotMatch(JSON.stringify(sent), /https?:|private/);
});

test('按钮续费和静音返回回调反馈，未知操作不写入', async t => {
    const env = createEnv();
    const sent = captureSends(t);
    await post(env, callback('renew1y:abc.com'));
    assert.equal((await read(env)).expirationDate, '2027-01-31');
    assert.match(sent[0].body.text, /TG 快捷续费/);
    await post(env, callback('mute:abc.com'));
    assert.equal((await read(env)).notifyEnabled, false);
    await post(env, callback('unknown:abc.com'));
    assert.equal(env.DOMAIN_KV.writes.length, 2);
    assert.equal(sent.length, 4);
    for (const call of sent.slice(1)) {
        assert.equal(call.method, 'answerCallbackQuery');
        assert.equal(call.body.callback_query_id, 'cb');
        assert.ok(call.body.text);
    }
});
