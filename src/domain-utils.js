// 管理页构建时也会引入本文件，日期和后缀规则由两端共用。
const MULTI_PART_SUFFIXES = new Set([
    'com.cn', 'net.cn', 'org.cn', 'gov.cn', 'edu.cn', 'ac.cn', 'co.uk', 'org.uk',
    'ac.uk', 'me.uk', 'co.jp', 'ne.jp', 'or.jp', 'com.hk', 'edu.hk', 'gov.hk',
    'com.tw', 'org.tw', 'idv.tw', 'com.au', 'net.au', 'org.au', 'co.nz', 'eu.org',
    'com.br', 'co.kr', 'com.sg', 'com.my', 'co.in', 'com.tr',
]);

export function isPrimaryDomain(domain) {
    const parts = domain.toLowerCase().split('.');
    const suffix = parts.slice(-2).join('.');
    return parts.every(Boolean) && parts.length === (MULTI_PART_SUFFIXES.has(suffix) ? 3 : 2);
}

export function getBeijingTodayYMD(now = new Date()) {
    return new Date(now.getTime() + 8 * 3600000).toISOString().slice(0, 10);
}

export function getBeijingTodayUTC(now = new Date()) {
    // 只比较日历日期，让当天和到期日都以 UTC 零点为计算原点。
    return Date.parse(getBeijingTodayYMD(now));
}

export function normalizeDateYMD(dateStr) {
    if (typeof dateStr !== 'string') return null;
    const value = dateStr.trim();
    if (!/^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?)?$/i.test(value)) return null;
    if (!Number.isFinite(Date.parse(value))) return null;
    // 保留注册局给出的日历日，拒绝会被 Date 自动滚到下个月的日期。
    const ymd = value.slice(0, 10);
    return new Date(ymd).toISOString().slice(0, 10) === ymd ? ymd : null;
}

export function calcDaysRemaining(expirationDateStr, now = new Date()) {
    const ymd = normalizeDateYMD(expirationDateStr);
    return ymd ? (Date.parse(ymd) - getBeijingTodayUTC(now)) / 86400000 : null;
}

export function addDurationToYMD(ymdStr, duration, unit) {
    const ymd = normalizeDateYMD(ymdStr);
    if (!ymd || !Number.isSafeInteger(duration) || duration < 1 || !['year', 'month'].includes(unit)) return null;
    const date = new Date(ymd);
    const day = date.getUTCDate();
    const months = unit === 'year' ? duration * 12 : duration;
    // 目标月的下一月第 0 天即目标月最后一天。
    date.setUTCMonth(date.getUTCMonth() + months + 1, 0);
    if (!Number.isFinite(date.getTime()) || date.getUTCFullYear() > 9999) return null;
    date.setUTCDate(Math.min(day, date.getUTCDate()));
    return date.toISOString().slice(0, 10);
}
