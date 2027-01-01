// 01-utils.js — 工具函数

function escapeHtml(value) {
    return String(value ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function sanitizeUrl(value) {
    try {
        const url = new URL(value);
        return ['http:', 'https:'].includes(url.protocol) ? url.href : '';
    } catch {
        return '';
    }
}

function isValidDomainFormat(domain) {
    const labels = domain.split('.');
    const suffix = labels.at(-1);
    return domain.length <= 253 && labels.length > 1 && /^(?:[a-z]{2,}|xn--[a-z0-9-]+)$/i.test(suffix)
        && labels.every(label => /^[a-z\d](?:[a-z\d-]{0,61}[a-z\d])?$/i.test(label));
}

function getDomainLevel(domain) {
    return isPrimaryDomain(domain) ? '一级域名' : '二级域名';
}

function calculateExpirationDate() {
    const date = document.getElementById('registrationDate').value;
    const period = Number(document.getElementById('renewalPeriod').value);
    const unit = document.getElementById('renewalUnit').value;
    const expiration = addDurationToYMD(date, period, unit);
    if (expiration) document.getElementById('expirationDate').value = expiration;
}

function getDomainStatus(expirationDateStr) {
    const daysRemaining = calcDaysRemaining(expirationDateStr);
    if (daysRemaining === null) {
        const statusText = expirationDateStr ? '日期格式错误' : '信息缺失';
        return { statusText, statusColor: '#94a3b8', daysRemaining: 'N/A' };
    }
    let statusText = '正常';
    let statusColor = '#10b981';

    if (daysRemaining <= 0) {
        statusText = '已到期';
        statusColor = '#ef4444';
    } else if (daysRemaining <= globalConfig.daysThreshold) {
        statusText = '将到期';
        statusColor = '#f59e0b';
    }

    return { statusText, statusColor, daysRemaining };
}
