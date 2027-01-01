import { calcDaysRemaining, getBeijingTodayYMD, getConfig, sendtgLongMessage } from './utils.js';
import { getDomainsFromKV } from './domain-store.js';
import { syncDomainsWhois } from './api/whois.js';
import { buildExpiringInlineKeyboard, buildExpiringSummaryMessage } from './notify.js';

export { getDomainsFromKV as getDomainsList };

export async function checkDomainsScheduled(env, { force = false, syncWhois = true, now = new Date() } = {}) {
    const config = getConfig(env);
    const todayYMD = getBeijingTodayYMD(now);
    const result = {
        ok: true, sent: false, error: null, todayYMD, expiringDomains: [], renewedDomains: [], skippedCount: 0,
    };
    try {
        const allDomains = await getDomainsFromKV(env);
        const enabled = allDomains.filter(record => record.notifyEnabled !== false);
        if (syncWhois) {
            const sync = await syncDomainsWhois(env, { records: enabled, now, maxCount: 5 });
            result.renewedDomains = sync.renewedDomains;
        }
        const renewals = new Map(result.renewedDomains.map(item => [item.domain, item]));
        const key = `notify_log:${todayYMD}`;
        const log = await env.DOMAIN_KV.get(key, { type: 'json' }) ?? {};
        for (const record of enabled) {
            const domain = record.domain;
            const renewal = renewals.get(domain);
            const expirationDate = renewal?.newExpirationDate ?? record.expirationDate;
            const daysRemaining = calcDaysRemaining(expirationDate, now);
            if (daysRemaining === null || daysRemaining > config.days) continue;
            if (!force) {
                if (daysRemaining < -config.expiredNotifyDays || log[domain] === daysRemaining) continue;
                if (config.notifyMode === 'schedule' && !config.notifySchedule.includes(daysRemaining)) continue;
            }
            result.expiringDomains.push({ domain, expirationDate, daysRemaining, system: renewal?.system ?? record.system });
        }
        result.skippedCount = allDomains.length - result.expiringDomains.length;
        if (!result.expiringDomains.length) return result;

        const items = result.expiringDomains;
        const message = buildExpiringSummaryMessage(items, { todayYMD, isManual: force });
        const delivery = await sendtgLongMessage(message, config.tgid, config.tgtoken, {
            reply_markup: config.tgWebhookSecret ? buildExpiringInlineKeyboard(items) : undefined,
        });
        if (!delivery.ok) {
            console.error('到期汇总发送失败', delivery.error);
            return { ...result, ok: false, error: delivery.error };
        }
        result.sent = true;
        for (const item of items) log[item.domain] = item.daysRemaining;
        await env.DOMAIN_KV.put(key, JSON.stringify(log), { expirationTtl: 48 * 3600 });
        console.log(`已发送 ${items.length} 个域名的到期汇总`);
    } catch (error) {
        result.ok = false;
        result.error = result.sent ? '汇总已发送，但写入提醒记录失败' : '读取或检查域名失败';
        console.error(result.error, error.message);
    }
    return result;
}
