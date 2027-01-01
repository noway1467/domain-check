import {
    addDurationToYMD, escapeHTML, getBeijingTodayYMD, getBeijingTodayUTC, getConfig, sendtgLongMessage,
} from './utils.js';

// 域名和注册商可能来自导入文件或第三方查询，禁止把夹带的链接和换行带进消息。
export function notificationText(value) {
    const text = String(value ?? '').replace(/(?:https?:)?\/\/\S+/gi, '[链接已隐藏]').replace(/[\r\n]+/g, ' ');
    return escapeHTML(text);
}

export function buildExpiringSummaryMessage(items, { todayYMD = getBeijingTodayYMD(), isManual = false } = {}) {
    const lines = [`<b>域名到期提醒${isManual ? '（手动检查）' : ''}</b> · ${escapeHTML(todayYMD)}`];
    let previousGroup;
    for (const item of [...items].sort((a, b) => a.daysRemaining - b.daysRemaining)) {
        const days = item.daysRemaining;
        let group = '🟡 即将到期';
        let status = `剩余 <b>${escapeHTML(days)}天</b>`;
        if (days < 0) {
            group = '🚨 已过期';
            status = `已过期 ${escapeHTML(-days)} 天`;
        } else if (days <= 7) {
            group = '🔴 紧急到期';
            if (days === 0) status = '今天到期！';
        }
        if (previousGroup !== group) lines.push('', `<b>${group}</b>`);
        previousGroup = group;
        lines.push(`<code>${notificationText(item.domain)}</code> · ${status}`,
            `到期日 ${notificationText(item.expirationDate)} · ${notificationText(item.system || '未填写')}`);
    }
    return lines.join('\n');
}

export function buildExpiringInlineKeyboard(items) {
    if (!items.length || items.length > 5) return undefined;
    const inline_keyboard = [];
    for (const { domain } of [...items].sort((a, b) => a.daysRemaining - b.daysRemaining)) {
        // Telegram 限制 callback_data 最多 64 字节，避免整个汇总因一个长域名被拒收。
        if (!/^[a-z\d.-]+$/i.test(domain) || domain.length > 56) return undefined;
        const label = items.length > 1
            ? (domain.length > 20 ? domain.slice(0, 17) + '…' : domain)
            : '';
        inline_keyboard.push([
            { text: label ? `✅ +1年 ${label}` : '✅ 续费+1年', callback_data: `renew1y:${domain}` },
            { text: label ? `🔕 停提醒 ${label}` : '🔕 停提醒', callback_data: `mute:${domain}` },
        ]);
    }
    return { inline_keyboard };
}

export function buildRenewalMessage({ domain, oldExpirationDate, newExpirationDate, duration, unit,
    system, source = 'manual', isTest = false }) {
    const labels = { manual: '手动续费', telegram: 'TG 快捷续费', whois_auto: 'WHOIS 自动检测到续费' };
    const lines = [
        `<b>✅ ${isTest ? '【测试消息】' : ''}${labels[source] || labels.manual}</b>`,
        `域名 <code>${notificationText(domain)}</code>`,
    ];
    if (duration) lines.push(`续费时长 ${escapeHTML(duration)} ${unit === 'month' ? '个月' : '年'}`);
    lines.push(`到期日 ${notificationText(oldExpirationDate)} → ${notificationText(newExpirationDate)}`,
        `注册商 ${notificationText(system || '未填写')}`);
    return lines.join('\n');
}

export async function sendRenewalNotification(env, payload) {
    const config = getConfig(env);
    const { ok, skipped, error } = await sendtgLongMessage(buildRenewalMessage(payload), config.tgid, config.tgtoken);
    return { ok, skipped, error };
}

export function buildTestMessage(type, now = new Date()) {
    const sample = { domain: 'example.com', system: 'Cloudflare' };
    const todayYMD = getBeijingTodayYMD(now);
    if (type === 'renewal') {
        return buildRenewalMessage({
            ...sample, oldExpirationDate: todayYMD, newExpirationDate: addDurationToYMD(todayYMD, 1, 'year'),
            duration: 1, unit: 'year', isTest: true,
        });
    }
    const expirationDate = new Date(getBeijingTodayUTC(now) + 7 * 86400000).toISOString().slice(0, 10);
    const message = buildExpiringSummaryMessage([{ ...sample, expirationDate, daysRemaining: 7 }], { todayYMD });
    return '【测试消息】\n' + message;
}
