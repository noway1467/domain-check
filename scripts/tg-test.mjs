// scripts/tg-test.mjs — 本地测试 TG 通知是否能真实送达
//
// 用法：
//   1. 在项目根目录建 .dev.vars（已在 .gitignore 中，不会被提交）：
//        TGTOKEN=123456:AAxxxxxxxxxxxxxxxxxxxx
//        TGID=123456789
//   2. node scripts/tg-test.mjs           发送一条模拟到期提醒
//      node scripts/tg-test.mjs --chatid   只查询你的 chat id（TGID 可留空）
//
// 走的是 src/utils.js 里生产环境同一个 sendtgMessage，以及 src/cron.js 同样的消息模板。

import { readFileSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { sendtgMessage } from '../src/utils.js';

const VARS_FILE = '.dev.vars';

// Node 自带的 fetch 默认不走 HTTPS_PROXY，国内直连 Telegram 会超时。
// 检测到代理变量但未启用代理支持时，带 --use-env-proxy 重新执行一次自己。
function reexecWithProxy() {
    if (process.env.NODE_USE_ENV_PROXY === '1' || process.env.__TG_TEST_REEXEC === '1') return;
    const hasProxy = ['HTTPS_PROXY', 'https_proxy', 'HTTP_PROXY', 'http_proxy', 'ALL_PROXY', 'all_proxy']
        .some(k => process.env[k]);
    if (!hasProxy) return;
    const major = Number(process.versions.node.split('.')[0]);
    if (major < 24) return; // --use-env-proxy 需要 Node 24+

    console.log('检测到代理设置，启用 Node 代理支持后重新运行…\n');
    const result = spawnSync(
        process.execPath,
        ['--use-env-proxy', new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'), ...process.argv.slice(2)],
        { stdio: 'inherit', env: { ...process.env, __TG_TEST_REEXEC: '1', NODE_USE_ENV_PROXY: '1' } }
    );
    process.exit(result.status ?? 1);
}
reexecWithProxy();

function loadVars() {
    if (!existsSync(VARS_FILE)) return {};
    const out = {};
    for (const line of readFileSync(VARS_FILE, 'utf8').split(/\r?\n/)) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith('#')) continue;
        const idx = trimmed.indexOf('=');
        if (idx === -1) continue;
        let value = trimmed.slice(idx + 1).trim();
        // 去掉可能的引号
        if ((value.startsWith('"') && value.endsWith('"')) ||
            (value.startsWith("'") && value.endsWith("'"))) {
            value = value.slice(1, -1);
        }
        out[trimmed.slice(0, idx).trim()] = value;
    }
    return out;
}

const vars = { ...loadVars(), ...process.env };
const tgtoken = vars.TGTOKEN || vars.TG_BOT_TOKEN;
const tgid = vars.TGID || vars.TG_CHAT_ID;
const mask = (v) => (v ? `已设置 (${v.length} 字符, 末4位 …${v.slice(-4)})` : '缺失');

console.log('配置检查:');
console.log(`  TGTOKEN: ${mask(tgtoken)}`);
console.log(`  TGID:    ${tgid ? tgid : '缺失'}`);
console.log('');

if (!tgtoken) {
    console.error(`✗ 没读到 TGTOKEN。请在 ${VARS_FILE} 里写上 TGTOKEN=你的bot token`);
    process.exit(1);
}

// 先验证 token 本身有效
let me;
try {
    me = await (await fetch(`https://api.telegram.org/bot${tgtoken}/getMe`)).json();
} catch (e) {
    // 区分"连不上"和"token 错"，否则会把网络问题误报成 token 问题
    const code = e.cause?.code || e.cause?.message || e.message;
    console.error(`✗ 连不上 api.telegram.org (${code})`);
    console.error('  本机需要能直连 Telegram（国内通常要代理）。');
    console.error('  已设置代理却还是超时，试试手动指定:');
    console.error('    HTTPS_PROXY=http://127.0.0.1:你的端口 node --use-env-proxy scripts/tg-test.mjs');
    console.error('  也可以跳过本机测试：把 TGID/TGTOKEN 配到 CF Worker 后台，Worker 侧出网不受限。');
    process.exit(1);
}

if (!me.ok) {
    console.error(`✗ token 无效: ${me.description || '未知错误'}`);
    process.exit(1);
}
console.log(`✓ token 有效，bot 为 @${me.result.username}`);

// --chatid：帮忙查 chat id
if (process.argv.includes('--chatid')) {
    const updates = await fetch(`https://api.telegram.org/bot${tgtoken}/getUpdates`).then(r => r.json());
    const chats = new Map();
    for (const u of updates.result || []) {
        const chat = (u.message || u.channel_post || u.my_chat_member || {}).chat;
        if (chat) chats.set(chat.id, chat);
    }
    if (chats.size === 0) {
        console.log('\n没查到任何对话。请先在 Telegram 里给这个 bot 发一句话（群里需 @它或发 /start），再重跑本命令。');
        process.exit(1);
    }
    console.log('\n查到以下 chat id，挑一个填进 TGID:');
    for (const c of chats.values()) {
        const name = c.title || [c.first_name, c.last_name].filter(Boolean).join(' ') || c.username || '';
        console.log(`  ${c.id}\t[${c.type}] ${name}`);
    }
    process.exit(0);
}

if (!tgid) {
    console.error(`\n✗ 没读到 TGID，无法发送。运行 node scripts/tg-test.mjs --chatid 查你的 chat id`);
    process.exit(1);
}

// 与 src/cron.js 中完全一致的消息模板
const sample = {
    domain: 'example.com',
    expirationDate: '2026-09-15',
    system: 'Cloudflare',
    systemURL: 'https://dash.cloudflare.com',
    registerAccount: 'admin@example.com',
};
const daysRemaining = 17;
const message = `
<b>🚨 域名到期提醒 🚨</b>
====================
🌐 域名: <code>${sample.domain}</code>
♻️ 将在 <b>${daysRemaining}天</b> 后过期！
📅 过期日期: ${sample.expirationDate}
🔗 注册商: <a href="${sample.systemURL}">${sample.system}</a>
👤 注册账号: <code>${sample.registerAccount}</code>
--------------------------
<i>（这是一条测试消息）</i>`;

console.log('\n发送测试消息…');
const sent = await sendtgMessage(message, tgid, tgtoken);

if (sent) {
    console.log('✓ 发送成功，去 Telegram 看一下有没有收到。');
    console.log('  收到了说明 TGID/TGTOKEN 正确，把这两个值配到 CF Worker 或 GitHub Secrets 即可。');
} else {
    console.error('✗ 发送失败，具体原因看上面的日志。');
    console.error('  最常见原因: chat id 填错，或还没跟 bot 建立过对话。');
    process.exit(1);
}
