import { getBeijingTodayYMD } from './domain-utils.js';
export * from './domain-utils.js';

const DEFAULT_SCHEDULE = [30, 14, 7, 5, 3, 2, 1, 0, -1, -3, -7];

function toPositiveInt(value, fallback) {
    const n = Number(value);
    return Number.isSafeInteger(n) && n > 0 ? n : fallback;
}

export function getConfig(env) {
    const days = toPositiveInt(env.DAYS, 30);
    const expired = String(env.EXPIRED_NOTIFY_DAYS ?? '').trim();
    const expiredNotifyDays = /^\d+$/.test(expired) && Number.isSafeInteger(Number(expired)) ? Number(expired) : 7;
    const custom = String(env.NOTIFY_SCHEDULE ?? '').split(',')
        .map(value => value.trim()).filter(value => /^-?\d+$/.test(value))
        .map(Number).filter(Number.isSafeInteger);
    const schedule = custom.length ? custom : DEFAULT_SCHEDULE;
    const notifySchedule = [...new Set([days, ...schedule])]
        .filter(day => day <= days && day >= -expiredNotifyDays).sort((a, b) => b - a);
    return {
        siteName: env.SITENAME || "域名到期监控",
        siteIcon: env.ICON || 'https://pan.811520.xyz/icon/domain-check.png',
        bgimgURL: env.BGIMG || 'https://pan.811520.xyz/icon/bg_light.webp',
        githubURL: env.GITHUB_URL || 'https://github.com/yutian81/domain-check',
        blogURL: env.BLOG_URL || 'https://blog.notett.com/post/2025/11/251118-domain-check/',
        blogName: env.BLOG_NAME || 'QingYun Blog',
        password: env.PASSWORD || "123123",
        days,
        expiredNotifyDays,
        notifyMode: env.NOTIFY_MODE === 'daily' ? 'daily' : 'schedule',
        notifySchedule,
        tgWebhookSecret: env.TG_WEBHOOK_SECRET,
        maxLoginAttempts: toPositiveInt(env.MAX_LOGIN_ATTEMPTS, 5),
        lockoutMinutes: toPositiveInt(env.LOCKOUT_MINUTES, 60),
        tgid: env.TGID || env.TG_CHAT_ID,
        tgtoken: env.TGTOKEN || env.TG_BOT_TOKEN
    };
}

export function escapeHTML(str) {
    return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

// 内联 CSS 字符串不会解析 HTML 实体，保留查询参数中的 &，仅编码可能结束字符串或样式块的字符。
export function escapeCssUrl(value) {
    return String(value ?? '').replace(/['"<>\\\r\n]/g, char => '%' + char.charCodeAt(0).toString(16).padStart(2, '0'));
}

export function formatDateToBeijing(dateStr) {
    return getBeijingTodayYMD(new Date(dateStr));
}

export async function telegramRequest(method, params, token, { sleep = ms => new Promise(resolve => setTimeout(resolve, ms)) } = {}) {
    const result = { ok: false, status: 0, error: null, messageId: null, skipped: false };
    if (!token || (method === 'sendMessage' && !params.chat_id)) {
        return { ...result, skipped: true, error: 'Telegram 配置不完整，请检查 TGID 和 TGTOKEN' };
    }
    for (let attempt = 0; attempt < 2; attempt++) {
        try {
            const response = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(params),
            });
            result.status = response.status;
            let data;
            try {
                data = response.json ? await response.json() : JSON.parse(await response.text());
            } catch {
                // 网关返回 HTML 错误页面时仍按 HTTP 状态决定是否重试。
                data = null;
            }
            if (response.ok && data?.ok === true) {
                return { ...result, ok: true, messageId: data.result?.message_id ?? null };
            }
            if (attempt === 0 && (response.status === 429 || response.status >= 500)) {
                const retryAfter = Number(data?.parameters?.retry_after);
                await sleep(retryAfter > 0 ? Math.min(retryAfter * 1000, 3000) : 1000);
                continue;
            }
            result.error = `Telegram HTTP ${response.status}：${data?.description || '请求失败或响应无效'}`;
        } catch {
            // fetch 异常可能包含带 Bot Token 的完整 URL。
            result.error = '无法连接 Telegram，请检查网络';
        }
        console.error(`Telegram ${method} 失败，HTTP ${result.status}`);
        return result;
    }
}

export async function sendtgMessageDetailed(message, tgid, tgtoken, options = {}) {
    return telegramRequest('sendMessage', {
        chat_id: tgid,
        text: message,
        parse_mode: 'HTML',
        disable_web_page_preview: true,
        reply_markup: options.reply_markup,
    }, tgtoken, options);
}

export async function sendtgMessage(message, tgid, tgtoken, options = {}) {
    return (await sendtgMessageDetailed(message, tgid, tgtoken, options)).ok;
}

const MESSAGE_LIMIT = 3800;

// 模板的标签在行内闭合。超长单行需要在分片边界重新打开标签，并保留完整实体和 Unicode 字符。
function splitLongLine(line) {
    const chunks = [];
    const tags = [];
    let current = '';
    let closing = '';
    for (const [token] of line.matchAll(/<\/?[a-z]+>|&(?:[a-z]+|#\d+);|./giu)) {
        if (current.length + token.length + closing.length > MESSAGE_LIMIT - 8) {
            chunks.push(current + closing);
            current = tags.join('');
        }
        current += token;
        if (token.startsWith('<')) {
            if (token.startsWith('</')) tags.pop();
            else tags.push(token);
            closing = tags.slice().reverse().map(tag => '</' + tag.slice(1)).join('');
        }
    }
    if (current) chunks.push(current);
    return chunks;
}

export async function sendtgLongMessage(message, tgid, tgtoken, options = {}) {
    if (message.length <= MESSAGE_LIMIT) return sendtgMessageDetailed(message, tgid, tgtoken, options);
    const parts = [];
    let part = '';
    for (const line of message.split('\n')) {
        if (part && part.length + line.length + 1 > MESSAGE_LIMIT) {
            parts.push(part);
            part = '';
        }
        if (line.length > MESSAGE_LIMIT) {
            parts.push(...splitLongLine(line));
        } else {
            part = part ? part + '\n' + line : line;
        }
    }
    if (part || !parts.length) parts.push(part);
    let result;
    for (const [index, text] of parts.entries()) {
        const markup = index === parts.length - 1 ? options.reply_markup : undefined;
        result = await sendtgMessageDetailed(text, tgid, tgtoken, { ...options, reply_markup: markup });
        if (!result.ok) break;
    }
    return result;
}

export function answerCallbackQuery(callbackQueryId, text, tgtoken) {
    return telegramRequest('answerCallbackQuery', {
        callback_query_id: callbackQueryId,
        text: String(text ?? '').slice(0, 200),
    }, tgtoken);
}
