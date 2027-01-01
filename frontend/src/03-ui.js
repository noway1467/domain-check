// 03-ui.js — 渲染函数

// 渲染域名信息概览
function renderSummary(domainsList) {
    const summaryEl = document.getElementById('summary');
    if (!summaryEl) return;

    const total = domainsList.length;
    let normalCount = 0;
    let expiringCount = 0;
    let expiredCount = 0;

    domainsList.forEach(domain => {
        const { statusText } = getDomainStatus(domain.expirationDate);
        if (statusText === '正常') normalCount++;
        else if (statusText === '将到期') expiringCount++;
        else if (statusText === '已到期') expiredCount++;
    });

    summaryEl.innerHTML = `
        <div class="summary-card ${currentStatusFilter === '全部' ? 'active' : ''}" style="--color: #4f46e5;" data-filter="全部">
            <h3><i class="fa fa-list-ol"></i> 全部</h3><p>${total}</p>
        </div>
        <div class="summary-card ${currentStatusFilter === '正常' ? 'active' : ''}" style="--color: #10b981;" data-filter="正常">
            <h3><i class="fa fa-check"></i> 正常</h3><p>${normalCount}</p>
        </div>
        <div class="summary-card ${currentStatusFilter === '将到期' ? 'active' : ''}" style="--color: #f59e0b;" data-filter="将到期">
            <h3><i class="fa fa-exclamation-triangle"></i> 将到期</h3><p>${expiringCount}</p>
        </div>
        <div class="summary-card ${currentStatusFilter === '已到期' ? 'active' : ''}" style="--color: #ef4444;" data-filter="已到期">
            <h3><i class="fa fa-times"></i> 已到期</h3><p>${expiredCount}</p>
        </div>`;

    summaryEl.querySelectorAll('.summary-card').forEach(card => {
        card.addEventListener('click', handleSummaryClick);
    });
}

function renderGroupTags(groupsStr) {
    if (!groupsStr) return '<span class="group-tag tag-ungrouped">未分组</span>';
    const tags = groupsStr.split(',').map(g => g.trim()).filter(Boolean)
        .map(g => `<span class="group-tag">${escapeHtml(g)}</span>`).join('');
    return `<span class="group-tags-container">${tags}</span>`;
}

function renderGroupTabs() {
    const tabsEl = document.getElementById('groupTabs');
    if (!tabsEl) return;
    const customGroups = new Set();

    allDomains.forEach(d => {
        (d.groups || '').split(',').map(g => g.trim()).filter(Boolean)
            // 与保留分组同名的标签不再单独出条，避免重复标签栏
            .filter(g => !RESERVED_GROUPS.includes(g))
            .forEach(g => customGroups.add(g));
    });

    const groups = [...RESERVED_GROUPS, ...[...customGroups].sort((a, b) => a.localeCompare(b, 'zh'))];
    tabsEl.innerHTML = groups.map(g =>
        `<button class="tab-btn ${currentGroup === g ? 'active' : ''}" data-group="${escapeHtml(g)}">${escapeHtml(g)}</button>`
    ).join('');
}

function createDomainCard(info) {
    const { statusText, statusColor, daysRemaining } = getDomainStatus(info.expirationDate);
    let progressPercentage = 0;
    let remainingText = 'N/A';
    let elapsedText = 'N/A';
    let progressPercentText = 'N/A';

    if (Number.isInteger(daysRemaining)) {
        remainingText = daysRemaining > 0 ? daysRemaining + ' 天' : '已到期';
        if (daysRemaining === 0) remainingText = '今天到期';
        const registrationOffset = calcDaysRemaining(info.registrationDate);
        if (registrationOffset !== null && daysRemaining > registrationOffset) {
            const totalDays = daysRemaining - registrationOffset;
            const elapsed = Math.min(totalDays, Math.max(0, -registrationOffset));
            progressPercentage = elapsed / totalDays * 100;
            progressPercentText = progressPercentage.toFixed(1) + '%';
            elapsedText = elapsed + ' 天';
        }
    }

    const displayDomain = escapeHtml(info.domain);
    const displayAccount = escapeHtml(info.registerAccount || 'N/A');
    const systemName = escapeHtml(info.system || 'N/A');
    const systemURL = sanitizeUrl(info.systemURL);
    const registrarHTML = systemURL
        ? `<a href="${escapeHtml(systemURL)}" target="_blank" rel="noopener noreferrer" title="点击直达">${systemName} <i class="fas fa-arrow-up-right-from-square registrar-link-icon"></i></a>`
        : systemName;
    const mutedIcon = info.notifyEnabled === false
        ? '<i class="fas fa-bell-slash muted-icon" title="到期提醒已关闭" aria-label="到期提醒已关闭"></i>' : '';
    const syncButton = isPrimaryDomain(info.domain)
        ? `<button class="card-action-icon whois-icon" data-domain="${displayDomain}" title="同步 WHOIS" aria-label="同步 WHOIS"><i class="fas fa-cloud-arrow-down"></i></button>` : '';

    const actionsHTML = `
        <div class="card-actions">
            <label class="card-check-wrap" title="选择此卡片">
                <input type="checkbox" class="card-checkbox" data-domain="${displayDomain}">
            </label>
            <div class="card-action-icons">
                ${syncButton}
                <i class="fas fa-copy card-action-icon copy-icon" data-domain="${displayDomain}" title="克隆此卡片"></i>
                <i class="fas fa-sync-alt card-action-icon renew-icon" data-domain="${displayDomain}" title="续费"></i>
                <i class="fas fa-edit card-action-icon edit-icon" data-domain="${displayDomain}" title="编辑"></i>
                <i class="fas fa-trash-alt card-action-icon delete-icon" data-domain="${displayDomain}" title="删除"></i>
            </div>
        </div>`;

    return `
        <div class="domain-card" style="--status-color: ${statusColor};">
            <div class="card-header">
                <span class="card-domain" data-domain="${displayDomain}" title="点击复制域名">${displayDomain}</span>
                ${mutedIcon}
                <span class="card-status"><span class="status-dot"></span>${statusText}</span>
            </div>

            <div class="card-remain">
                <span class="card-remain-value">${remainingText}</span>
                ${daysRemaining > 0 ? '<span class="card-remain-label">剩余</span>' : ''}
            </div>

            <div class="card-info">
                <div class="info-row">
                    <span class="info-label"><i class="fa fa-registered"></i> 注册商</span>
                    <span class="info-value">${registrarHTML}</span>
                </div>
                <div class="info-row">
                    <span class="info-label"><i class="fa fa-user"></i> 账号</span>
                    <span class="info-value">${displayAccount}</span>
                </div>
                <div class="info-row">
                    <span class="info-label"><i class="fa fa-calendar-plus"></i> 注册</span>
                    <span class="info-value">${escapeHtml(info.registrationDate || 'N/A')}</span>
                </div>
                <div class="info-row">
                    <span class="info-label"><i class="fa fa-calendar-xmark"></i> 到期</span>
                    <span class="info-value info-value-strong">${escapeHtml(info.expirationDate || 'N/A')}</span>
                </div>
            </div>

            <div class="card-groups">${renderGroupTags(info.groups)}</div>

            <div class="card-footer">
                <div class="progress-meta">
                    <span>已用 ${elapsedText}</span>
                    <span>${progressPercentText}</span>
                </div>
                <div class="progress-bar-container">
                    <div class="progress-bar" style="width: ${progressPercentage}%;"></div>
                </div>
                ${actionsHTML}
            </div>
        </div>`;
}

// 极简视图的一行：只保留域名、状态、剩余、到期
function createCompactRow(info) {
    const { statusText, statusColor, daysRemaining } = getDomainStatus(info.expirationDate);
    let remainingText = 'N/A';
    if (Number.isInteger(daysRemaining)) {
        remainingText = daysRemaining > 0 ? `${daysRemaining} 天` : '已到期';
    }

    return `
        <div class="compact-row" style="--status-color: ${statusColor};">
            <span class="compact-domain" data-domain="${escapeHtml(info.domain)}" title="点击复制域名">${escapeHtml(info.domain)}</span>
            <span class="compact-status"><span class="status-dot"></span>${statusText}</span>
            <span class="compact-remain">${remainingText}</span>
            <span class="compact-date">${escapeHtml(info.expirationDate || 'N/A')}</span>
        </div>`;
}

function renderCompactList(domains) {
    return `
        <div class="compact-list">
            <div class="compact-row compact-head">
                <span>域名</span>
                <span>状态</span>
                <span>剩余</span>
                <span>到期日期</span>
            </div>
            ${domains.map(createCompactRow).join('')}
        </div>`;
}

// 切换视图并记住选择
function setViewMode(mode) {
    currentViewMode = mode === 'compact' ? 'compact' : 'card';
    try {
        localStorage.setItem(VIEW_STORAGE_KEY, currentViewMode);
    } catch (e) {
        // 隐私模式下 localStorage 可能不可用，忽略即可
    }
    document.querySelectorAll('#viewToggle .view-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.view === currentViewMode);
    });
    renderDomainCards();
}

function initViewMode() {
    let saved = null;
    try {
        saved = localStorage.getItem(VIEW_STORAGE_KEY);
    } catch (e) { /* 忽略 */ }
    currentViewMode = saved === 'compact' ? 'compact' : 'card';
    document.querySelectorAll('#viewToggle .view-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.view === currentViewMode);
    });
}

function renderDomainCards() {
    const listEl = document.getElementById('domainList');
    const start = (currentPage - 1) * ITEMS_PER_PAGE;
    const domainsToRender = currentFilteredDomains.slice(start, start + ITEMS_PER_PAGE);

    listEl.classList.toggle('compact-mode', currentViewMode === 'compact');

    if (domainsToRender.length === 0) {
        listEl.innerHTML = '<p class="empty-hint">没有符合条件的域名记录</p>';
    } else if (currentViewMode === 'compact') {
        listEl.innerHTML = renderCompactList(domainsToRender);
    } else {
        listEl.innerHTML = domainsToRender.map(createDomainCard).join('');
    }

    listEl.querySelectorAll('.card-domain, .compact-domain').forEach(el => {
        el.addEventListener('click', e => {
            navigator.clipboard.writeText(e.target.dataset.domain);
            showAlert(`已复制域名: ${e.target.dataset.domain}`);
        });
    });

    listEl.querySelectorAll('.whois-icon').forEach(button => {
        button.addEventListener('click', () => runAdminAction(button, '/api/whois/sync', { domain: button.dataset.domain }));
    });

    listEl.querySelectorAll('.edit-icon').forEach(el => {
        el.addEventListener('click', e => {
            const domainInfo = allDomains.find(d => d.domain === e.target.dataset.domain);
            if (domainInfo) openDomainForm(domainInfo);
        });
    });

    listEl.querySelectorAll('.renew-icon').forEach(el => {
        el.addEventListener('click', e => {
            const domainInfo = allDomains.find(d => d.domain === e.target.dataset.domain);
            if (domainInfo) openRenewModal(domainInfo);
        });
    });

    listEl.querySelectorAll('.copy-icon').forEach(el => {
        el.addEventListener('click', e => {
            const domainInfo = allDomains.find(d => d.domain === e.target.dataset.domain);
            if (domainInfo) openDomainFormWithCopy(domainInfo);
        });
    });

    listEl.querySelectorAll('.delete-icon').forEach(el => {
        el.addEventListener('click', async e => {
            const domain = e.target.dataset.domain;
            if (await showConfirm(`确定要删除域名 ${domain} 吗？`)) {
                await deleteDomain(domain);
            }
        });
    });

    renderPagination();
}

function renderPagination() {
    const paginationEl = document.getElementById('pagination');
    const totalPages = Math.ceil(currentFilteredDomains.length / ITEMS_PER_PAGE);
    if (totalPages <= 1) {
        paginationEl.innerHTML = '';
        return;
    }

    let html = `<button class="page-btn" ${currentPage === 1 ? 'disabled' : ''} data-page="${currentPage - 1}"><i class="fas fa-arrow-left"></i></button>`;
    const startPage = Math.max(1, currentPage - 2);
    const endPage = Math.min(totalPages, currentPage + 2);
    if (startPage > 1) {
        html += '<button class="page-btn" data-page="1">1</button>';
        if (startPage > 2) html += '<span class="page-dots">...</span>';
    }
    for (let i = startPage; i <= endPage; i++) {
        html += `<button class="page-btn ${currentPage === i ? 'active' : ''}" data-page="${i}">${i}</button>`;
    }
    if (endPage < totalPages) {
        if (endPage < totalPages - 1) html += '<span class="page-dots">...</span>';
        html += `<button class="page-btn" data-page="${totalPages}">${totalPages}</button>`;
    }
    html += `<button class="page-btn" ${currentPage === totalPages ? 'disabled' : ''} data-page="${currentPage + 1}"><i class="fas fa-arrow-right"></i></button>`;

    paginationEl.innerHTML = html;
    paginationEl.querySelectorAll('.page-btn').forEach(button => {
        button.addEventListener('click', e => {
            const page = parseInt(e.target.closest('.page-btn').dataset.page);
            if (page >= 1 && page <= totalPages) {
                currentPage = page;
                renderDomainCards();
            }
        });
    });
}
