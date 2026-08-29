// src/utils.js

// 解析正整数环境变量，非法值回落到默认值
// 直接用 Number() 时，DAYS 填成非法值会得到 NaN，所有比较恒为 false，通知会静默失效
function toPositiveInt(value, fallback) {
    const n = Number(value);
    return Number.isFinite(n) && n > 0 ? Math.floor(n) : fallback;
}

// 从环境变量读取配置
export function getConfig(env) {
    return {
        siteName: env.SITENAME || "域名到期监控",
        siteIcon: env.ICON || 'https://pan.811520.xyz/icon/domain-check.png',
        bgimgURL: env.BGIMG || 'https://pan.811520.xyz/icon/bg_light.webp',
        githubURL: env.GITHUB_URL || 'https://github.com/yutian81/domain-check',
        blogURL: env.BLOG_URL || 'https://blog.notett.com/post/2025/11/251118-domain-check/',
        blogName: env.BLOG_NAME || 'QingYun Blog',
        password: env.PASSWORD || "123123",
        days: toPositiveInt(env.DAYS, 30), // 用于前端即将到期判断
        maxLoginAttempts: toPositiveInt(env.MAX_LOGIN_ATTEMPTS, 5),
        lockoutMinutes: toPositiveInt(env.LOCKOUT_MINUTES, 60),
        tgid: env.TGID || env.TG_CHAT_ID,
        tgtoken: env.TGTOKEN || env.TG_BOT_TOKEN
    };
}

// 转义 HTML 特殊字符
// TG 用 parse_mode: HTML，域名或注册商里带 < & 会让整条消息 400 失败
export function escapeHTML(str) {
    return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
}

// 格式化日期为北京时间 YYYY-MM-DD
export function formatDateToBeijing(dateStr) {
    const date = new Date(dateStr);
    const beijingTime = new Date(date.getTime() + 8 * 60 * 60 * 1000);
    return beijingTime.toISOString().split('T')[0];
}

// 判断是否为一级域名（返回布尔值）
export function isPrimaryDomain(domain) {
    const parts = domain.split('.');
    return parts.length <= 2;
}

// TG通知函数
export async function sendtgMessage(message, tgid, tgtoken) {
    if (!tgid || !tgtoken) {
        // 缺任意一个都推不出去，明确写进日志，避免静默失败
        console.warn(`Telegram 未配置完整，跳过推送 (TGID: ${tgid ? '已设置' : '缺失'}, TGTOKEN: ${tgtoken ? '已设置' : '缺失'})`);
        return false;
    }
    const url = `https://api.telegram.org/bot${tgtoken}/sendMessage`;
    const params = {
        chat_id: tgid,
        text: message,
        parse_mode: "HTML"
    };
    try {
        const resp = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(params),
        });
        if (!resp.ok) {
            // Telegram 会用 4xx 说明原因（chat 不存在、token 无效、HTML 标签不合法等）
            const detail = await resp.text().catch(() => '');
            console.error(`Telegram 推送失败 HTTP ${resp.status}: ${detail}`);
            return false;
        }
        return true;
    } catch (error) {
        console.error('Telegram 消息推送失败:', error);
        return false;
    }
}
