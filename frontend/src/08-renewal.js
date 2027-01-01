// 08-renewal.js — 续费模态框逻辑

// 打开续费模态框
function openRenewModal(domainInfo) {
    const overlay = document.getElementById('renewOverlay');
    if (!overlay) return;

    // 设置域名显示
    document.getElementById('renewDomainName').textContent = domainInfo.domain;

    // 默认值：续费1年
    document.getElementById('renewDuration').value = 1;
    document.getElementById('renewUnitSelect').value = 'year';
    document.getElementById('renewNotify').checked = true;

    // 存储当前操作的域名数据
    overlay.dataset.domain = domainInfo.domain;

    overlay.style.display = 'flex';
}

// 关闭续费模态框
function closeRenewModal() {
    const overlay = document.getElementById('renewOverlay');
    if (overlay) overlay.style.display = 'none';
}

// 提交续费
async function submitRenew() {
    const overlay = document.getElementById('renewOverlay');
    const domain = overlay.dataset.domain;
    const duration = Number(document.getElementById('renewDuration').value);
    const notify = document.getElementById('renewNotify').checked;
    const unit = document.getElementById('renewUnitSelect').value;

    if (!domain) return;

    if (!Number.isInteger(duration) || duration < 1 || duration > 100) {
        showAlert('续费时长必须为 1 至 100 的整数');
        return;
    }

    const button = document.getElementById('renewConfirmBtn');
    button.disabled = true;
    try {
        const result = await renewDomain(domain, duration, unit, notify);
        closeRenewModal();

        const unitLabel = unit === 'year' ? '年' : '月';
        const message = `${domain} 已续费${duration}${unitLabel}\n到期时间：${result.newExpirationDate}`;
        if (result.notifyError) showAlert(`${message}\n通知未发送：${result.notifyError}`);
        else showSuccess(message + (result.notified ? '\nTG 通知已发送' : ''));

        lastOperatedDomain = domain;
        await fetchDomains();
    } catch (error) {
        showError('续费失败: ' + error.message);
    } finally {
        button.disabled = false;
    }
}
