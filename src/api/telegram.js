import { constantTimeEqual } from '../auth.js';
import { getDomain, getDomainsFromKV, saveDomain } from '../domain-store.js';
import { checkDomainsScheduled } from '../cron.js';
import { buildExpiringSummaryMessage, notificationText } from '../notify.js';
import {
    answerCallbackQuery, calcDaysRemaining, getBeijingTodayYMD, getConfig, sendtgLongMessage, telegramRequest,
} from '../utils.js';
import { renewDomain } from './domains.js';

const HELP = [
    '<b>域名到期监控</b>',
    '/list 查看全部域名',
    '/expiring 查看近期到期域名',
    '/check 同步并立即检查到期提醒',
    '/renew example.com 1y 更新到期日（默认 1 年，6m 表示 6 个月）',
    '/mute example.com 关闭到期提醒',
    '/unmute example.com 开启到期提醒',
    '/help 查看帮助',
].join('\n');

export async function handleWebhookSetup({ request, env }) {
    const { tgtoken, tgWebhookSecret } = getConfig(env);
    if (!tgtoken || !tgWebhookSecret) {
        return Response.json({ success: false, error: '请配置 TGTOKEN 和 TG_WEBHOOK_SECRET' }, { status: 400 });
    }
    const { ok, error } = await telegramRequest('setWebhook', {
        url: new URL('/telegram/webhook', request.url).href,
        secret_token: tgWebhookSecret,
        allowed_updates: ['message', 'callback_query'],
        max_connections: 1,
    }, tgtoken);
    return Response.json({ success: ok, error }, { status: ok ? 200 : 502 });
}

async function listDomains(env, expiringOnly) {
    const config = getConfig(env);
    const records = await getDomainsFromKV(env);
    if (!expiringOnly) {
        if (!records.length) return '暂无域名记录';
        return records.map(item => {
            const mute = item.notifyEnabled === false ? ' 🔕' : '';
            return `<code>${notificationText(item.domain)}</code> · ${notificationText(item.expirationDate || '未填写')}${mute}`;
        }).join('\n');
    }
    const now = new Date();
    const items = records.map(item => ({ ...item, daysRemaining: calcDaysRemaining(item.expirationDate, now) }))
        .filter(item => item.notifyEnabled && item.daysRemaining !== null &&
            item.daysRemaining >= -config.expiredNotifyDays && item.daysRemaining <= config.days);
    if (!items.length) return '近期没有需要提醒的域名';
    return buildExpiringSummaryMessage(items, { todayYMD: getBeijingTodayYMD(now) });
}

async function handleAction(env, command, domain, period, updateId) {
    if (!domain) return '请提供域名，发送 /help 查看用法';
    if (command === '/renew') {
        const match = /^(\d{1,3})([ym])$/i.exec(period ?? '1y');
        if (!match) return '续费格式为 /renew example.com 1y 或 6m';
        // Telegram 可能重投同一次更新，避免再次累加续费周期。
        const key = `tg_renew:${updateId}`;
        const hasId = Number.isSafeInteger(updateId);
        if (hasId && await env.DOMAIN_KV.get(key)) return '本次续费已处理';
        const result = await renewDomain(env, {
            domain, duration: Number(match[1]), unit: match[2].toLowerCase() === 'y' ? 'year' : 'month',
        }, 'telegram');
        if (result.error) return result.error;
        if (hasId) await env.DOMAIN_KV.put(key, '1', { expirationTtl: 48 * 3600 });
        return result.notified ? null : '到期日已更新，续费通知发送失败';
    }
    const record = await getDomain(env, domain);
    if (!record) return '未找到域名';
    record.notifyEnabled = command === '/unmute';
    await saveDomain(env, record);
    return record.notifyEnabled ? '已开启到期提醒' : '已关闭到期提醒';
}

async function handleCommand(env, text, updateId) {
    const [name, domain, period, extra] = text.trim().split(/\s+/);
    const command = name.split('@')[0].toLowerCase();
    switch (command) {
        case '/start':
        case '/help': return HELP;
        case '/list': return listDomains(env, false);
        case '/expiring': return listDomains(env, true);
        case '/check': {
            const result = await checkDomainsScheduled(env, { force: true });
            if (!result.ok) return '检查或发送失败，请查看 Worker 日志';
            return result.sent ? null : '检查完成，没有需要提醒的域名';
        }
        case '/renew':
        case '/mute':
        case '/unmute':
            if (extra || (command !== '/renew' && period)) return '参数有误，发送 /help 查看用法';
            return handleAction(env, command, domain, period, updateId);
        default: return null;
    }
}

export async function handleTelegramWebhook(request, env) {
    const config = getConfig(env);
    if (!config.tgWebhookSecret) return new Response('Not Found', { status: 404 });
    if (request.method !== 'POST') return new Response('Method Not Allowed', { status: 405 });
    const secret = request.headers.get('X-Telegram-Bot-Api-Secret-Token') || '';
    if (!await constantTimeEqual(secret, config.tgWebhookSecret)) return new Response('Forbidden', { status: 403 });
    const update = await request.json().catch(() => null);
    if (!update) return new Response('Bad Request', { status: 400 });
    const callback = update.callback_query;
    const message = callback ? callback.message : update.message;
    if (!config.tgid || !config.tgtoken || message?.chat?.id == null || String(message.chat.id) !== String(config.tgid)) {
        return new Response('OK');
    }
    try {
        if (callback) {
            const action = /^(renew1y|mute):([a-z\d.-]+)$/i.exec(callback.data);
            let feedback = '无法识别此操作';
            if (action) {
                const command = action[1] === 'renew1y' ? '/renew' : '/mute';
                feedback = await handleAction(env, command, action[2], undefined, update.update_id);
            }
            await answerCallbackQuery(callback.id, feedback || '已续费 1 年', config.tgtoken);
        } else if (typeof message.text === 'string') {
            const reply = await handleCommand(env, message.text, update.update_id);
            if (reply) await sendtgLongMessage(reply, config.tgid, config.tgtoken);
        }
    } catch (error) {
        console.error('Telegram 指令处理失败', error.message);
        const failure = '操作未完成，请核对域名记录';
        if (callback) await answerCallbackQuery(callback.id, failure, config.tgtoken);
        else await sendtgLongMessage(failure, config.tgid, config.tgtoken);
    }
    return new Response('OK');
}
