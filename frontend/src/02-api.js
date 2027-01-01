// 02-api.js — 数据操作函数

// 导出数据: GET /api/domains
async function exportData() {
    try {
        const response = await fetch(DOMAINS_API);
        if (!response.ok) throw new Error('获取数据失败');

        const data = await response.json();
        const jsonString = JSON.stringify(data, null, 2);
        const blob = new Blob([jsonString], { type: 'application/json' });
        
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        const date = new Date().toISOString().split('T')[0];
        a.download = `domain_list_backup_${date}.json`;
        
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        showSuccess('域名数据已成功导出为 JSON 文件！');
    } catch (error) {
        console.error('导出数据失败:', error);
        showError('导出数据失败: ' + error.message);
    }
}

// 导入数据: PUT /api/domains
function importData() {
    const fileInput = document.getElementById('importFileInput');
    if (!fileInput) return;
    fileInput.click();
    
    fileInput.onchange = async (event) => {
        const file = event.target.files[0];
        if (!file) return;
        if (!(await showConfirm(`确定要导入文件 ${file.name} 吗？\n警告: 这将替换所有现有域名数据!`))) {
            fileInput.value = '';
            return;
        }

        try {
            const reader = new FileReader();
            reader.onload = async (e) => {
                try {
                    const jsonContent = e.target.result;
                    const domainsToImport = JSON.parse(jsonContent);
                    if (!Array.isArray(domainsToImport)) { throw new Error('JSON 文件格式错误，须为域名数组'); }

                    const response = await fetch(DOMAINS_API, {
                        method: 'PUT',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify(domainsToImport),
                    });

                    if (!response.ok) {
                        const errorData = await response.json().catch(() => ({ error: '服务器错误' }));
                        throw new Error(errorData.error || response.statusText);
                    }
                    
                    const result = await response.json();
                    showSuccess(`数据导入成功！共导入 ${result.count} 个域名`);
                    await fetchDomains();
                } catch (jsonError) {
                    console.error('导入文件处理失败:', jsonError);
                    showError('导入文件处理失败: ' + jsonError.message);
                } finally {
                    fileInput.value = '';
                }
            };
            reader.readAsText(file);
        } catch (error) {
            console.error('读取文件失败:', error);
            showError('读取文件失败: ' + error.message);
            fileInput.value = '';
        }
    };
}

// 续费域名: PATCH /api/domains
async function renewDomain(domain, duration, unit, notify) {
    try {
        const response = await fetch(DOMAINS_API, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ domain, duration, unit, notify }),
        });

        if (!response.ok) {
            const errorData = await response.json().catch(() => ({ error: '续费失败' }));
            throw new Error(errorData.error || response.statusText);
        }

        return await response.json();
    } catch (error) {
        console.error('续费失败:', error);
        throw error;
    }
}

async function runAdminAction(button, path, payload = {}) {
    const icon = button.querySelector('i');
    const iconClass = icon.className;
    button.disabled = true;
    button.setAttribute('aria-busy', 'true');
    icon.className = 'fas fa-spinner fa-spin';
    try {
        const response = await fetch(path, {
            method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
        });
        if (response.redirected) throw new Error('登录已过期，请重新登录');
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || '操作失败');
        if (path === '/api/notify/test') {
            if (!result.ok) throw new Error(result.error);
            showSuccess('测试通知已发送到 Telegram');
            return;
        }
        const renewals = result.renewedDomains;
        if (renewals.length) await fetchDomains();
        const failedNotifications = renewals.filter(item => item.notifyError).length;
        const lines = [];
        if (path === '/api/whois/sync') {
            lines.push(`已查询 ${result.checked} 个域名，更新 ${result.updated} 个到期日`);
            for (const item of result.errors) lines.push(`${item.domain}：${item.error}`);
        } else {
            if (result.sent) lines.push(`已发送 ${result.expiringDomains.length} 个域名的到期汇总`);
            else if (result.ok) lines.push('没有需要提醒的域名');
            if (renewals.length) lines.push(`WHOIS 已更新 ${renewals.length} 个到期日`);
            if (result.error) lines.push(result.error);
        }
        if (failedNotifications) lines.push(`${failedNotifications} 条续费通知未发送`);
        const hasError = result.error || result.errors?.length || failedNotifications;
        if (hasError) showError(lines.join('\n'));
        else showSuccess(lines.join('\n'));
    } catch (error) {
        showError(error.message);
    } finally {
        icon.className = iconClass;
        button.disabled = false;
        button.removeAttribute('aria-busy');
    }
}

// 批量删除选中的域名
async function batchDeleteDomains(domains) {
    if (!domains || domains.length === 0) {
        showAlert('请先勾选要删除的域名');
        return;
    }
    if (!(await showConfirm(`确定要删除选中的 ${domains.length} 个域名吗？`))) return;

    try {
        const response = await fetch(DOMAINS_API, {
            method: 'DELETE',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(domains),
        });

        if (!response.ok) {
            const errorData = await response.json().catch(() => ({ error: '删除失败' }));
            throw new Error(errorData.error || response.statusText);
        }

        const result = await response.json();
        showSuccess(`成功删除 ${result.deletedCount || domains.length} 个域名`);
        currentPage = 1;
        await fetchDomains();
    } catch (error) {
        console.error('批量删除失败:', error);
        showError('批量删除失败: ' + error.message);
    }
}
// 取到期时间的毫秒数，用于排序。缺失或格式错误返回 null
function expiryTime(domain) {
    if (!domain.expirationDate) return null;
    const t = Date.parse(domain.expirationDate);
    return Number.isNaN(t) ? null : t;
}

// 按状态分档：已到期 → 将到期 → 正常 → 信息缺失
function statusPriority(domain) {
    const { statusText } = getDomainStatus(domain.expirationDate);
    if (statusText === '已到期') return 1;
    if (statusText === '将到期') return 2;
    if (statusText === '正常') return 3;
    return 4;
}

// 按到期时间比较。没有到期日的一律排到最后，不受升降序影响，
// 否则降序时一堆"信息缺失"会顶在最前面挡住真正要看的域名
function compareByExpiry(a, b, desc) {
    const ta = expiryTime(a);
    const tb = expiryTime(b);
    if (ta === null && tb === null) return a.domain.localeCompare(b.domain);
    if (ta === null) return 1;
    if (tb === null) return -1;
    if (ta !== tb) return desc ? tb - ta : ta - tb;
    return a.domain.localeCompare(b.domain);
}

// 域名排序逻辑。返回新数组，不改动传入的数组
function sortDomains(domains) {
    const sorted = [...domains];
    sorted.sort((a, b) => {
        // 刚操作过的域名临时置顶，方便确认改动结果
        if (lastOperatedDomain) {
            if (a.domain === lastOperatedDomain) return -1;
            if (b.domain === lastOperatedDomain) return 1;
        }

        if (currentSortMode === 'expiry-asc') return compareByExpiry(a, b, false);
        if (currentSortMode === 'expiry-desc') return compareByExpiry(a, b, true);
        if (currentSortMode === 'domain-asc') return a.domain.localeCompare(b.domain);

        // 默认：先按状态分档，同档内按到期时间从近到远
        const priorityA = statusPriority(a);
        const priorityB = statusPriority(b);
        if (priorityA !== priorityB) return priorityA - priorityB;
        return compareByExpiry(a, b, false);
    });
    return sorted;
}

// 切换排序方式并记住选择
function setSortMode(mode) {
    currentSortMode = SORT_MODES.includes(mode) ? mode : 'status';
    try {
        localStorage.setItem(SORT_STORAGE_KEY, currentSortMode);
    } catch (e) {
        // 隐私模式下 localStorage 可能不可用，忽略即可
    }
    allDomains = sortDomains(allDomains);
    currentPage = 1;
    applyFiltersAndSearch();
}

function initSortMode() {
    let saved = null;
    try {
        saved = localStorage.getItem(SORT_STORAGE_KEY);
    } catch (e) { /* 忽略 */ }
    currentSortMode = SORT_MODES.includes(saved) ? saved : 'status';
    const select = document.getElementById('sortSelect');
    if (select) select.value = currentSortMode;
}

function resetFiltersAndRender() {
    lastOperatedDomain = null;
    currentStatusFilter = '';
    currentGroup = '全部';
    renderGroupTabs();
    applyFiltersAndSearch();
}

async function fetchDomains() {
    try {
        const response = await fetch(DOMAINS_API);
        if (!response.ok) throw new Error('获取域名失败');
        const data = await response.json();

        allDomains = sortDomains(data.map(d => ({ ...d })));
        resetFiltersAndRender();
    } catch (error) {
        console.error('获取域名失败:', error);
        showError('无法加载域名数据, 请检查API连接或登录状态');
    }
}

// 提交 (添加/编辑) 域名
async function submitDomainForm(e) {
    e.preventDefault();
    // 保存前先确认输入框里残留的分组名，否则会被丢掉
    commitPendingGroupTag(false);
    const modal = document.getElementById('domainFormModal');
    const domainValue = document.getElementById('domain').value.trim();
    
    if (!isValidDomainFormat(domainValue)) {
        showAlert('请输入有效的域名格式，例如: example.com 或 sub.example.com');
        return;
    }
    
    const isPrimary = isPrimaryDomain(domainValue);
    let newDomainData = {
        originalDomain: document.getElementById('editOriginalDomain').value || domainValue,
        domain: domainValue,
        registrationDate: document.getElementById('registrationDate').value,
        expirationDate: document.getElementById('expirationDate').value,
        system: document.getElementById('system').value,
        systemURL: document.getElementById('systemURL').value,
        registerAccount: document.getElementById('registerAccount').value,
        notifyEnabled: document.getElementById('notifyEnabled').checked,
        groups: document.getElementById('groups').value,
        renewalPeriod: document.getElementById('renewalPeriod').value ? parseInt(document.getElementById('renewalPeriod').value) : null,
        renewalUnit: document.getElementById('renewalUnit').value || null,
    };
    
    if (isPrimary) {
        ['registrationDate', 'expirationDate', 'system', 'systemURL'].forEach(key => {
            if (!newDomainData[key]) { newDomainData[key] = ""; }
        });
    }

    try {
        const response = await fetch(DOMAINS_API, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(newDomainData),
        });

        let responseData = {};
        try {
            responseData = await response.json();
        } catch (e) {
        }
        
        if (response.status === 409) { throw new Error('域名已存在，请勿重复添加'); }
        if (response.status === 422) { throw new Error(responseData.error || '信息不完整，请检查必填项'); }
        if (!response.ok) { throw new Error(responseData.error || response.statusText || '保存失败'); }
        
        modal.style.display = 'none';
        showSuccess(`域名 ${newDomainData.domain} 保存成功！`);
        lastOperatedDomain = newDomainData.domain;
        await fetchDomains();
    } catch (error) {
        console.error('保存域名失败:', error);
        showError('保存域名失败: ' + error.message);
    }
}

// 删除域名
async function deleteDomain(domain) {
    const domainsToDelete = [domain]; 

    try {
        const response = await fetch(DOMAINS_API, {
            method: 'DELETE',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(domainsToDelete), 
        });

        let responseData = {};
        try {
            responseData = await response.json();
        } catch (e) {
        }

        if (response.status === 404) {
             showAlert(`域名 ${domain} 未找到或已被删除`);
        } else if (!response.ok) {
            throw new Error(responseData.error || response.statusText || '删除失败');
        }
        
        const deletedCount = responseData.deletedCount || domainsToDelete.length;
        showSuccess(`域名 ${domain} 已删除！`);

        currentPage = 1;
        await fetchDomains();
    } catch (error) {
        console.error('删除域名失败:', error);
        showError('删除域名失败: ' + error.message);
    }
}
