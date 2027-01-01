import { getConfig, sendtgMessageDetailed } from '../utils.js';
import { buildTestMessage } from '../notify.js';
import { checkDomainsScheduled } from '../cron.js';

export async function handleNotifyTest({ env, body }) {
    const { type = 'expiry' } = body;
    const { tgid, tgtoken } = getConfig(env);
    const configured = Boolean(tgid && tgtoken);
    if (!['expiry', 'renewal'].includes(type)) {
        return Response.json({ success: false, ok: false, configured, error: '通知类型必须为 expiry 或 renewal' }, { status: 400 });
    }
    const { ok, error } = await sendtgMessageDetailed(buildTestMessage(type), tgid, tgtoken);
    return Response.json({ success: ok, ok, configured, error });
}

export async function handleNotifyCheck({ env, body }) {
    return Response.json(await checkDomainsScheduled(env, { force: true, syncWhois: body.syncWhois !== false }));
}
