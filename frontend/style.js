export const HTML_CSS = `

* {
    font-family: "Inter", "PingFang SC", "HarmonyOS Sans SC", "Microsoft YaHei", -apple-system,
                 "Segoe UI", "Helvetica Neue", Arial,
                 "Apple Color Emoji", "Segoe UI Emoji", "Segoe UI Symbol", "Noto Color Emoji",
                 sans-serif;
    box-sizing: border-box;
}

:root {
    --primary: #4f46e5;
    --primary-hover: #4338ca;
    --primary-soft: #eef2ff;
    --primary-bg-light: rgba(79, 70, 229, 0.10);
    --danger: #ef4444;
    --danger-hover: #dc2626;
    --success: #10b981;
    --warning: #f59e0b;
    --accent: #8b5cf6;
    --text-color: #0f172a;
    --text-secondary: #64748b;
    --text-muted: #94a3b8;
    --border-color: #e2e8f0;
    --surface: rgba(255, 255, 255, 0.92);
    --surface-solid: #ffffff;
    --surface-muted: #f8fafc;
    --radius-sm: 8px;
    --radius: 12px;
    --radius-lg: 16px;
    --shadow-sm: 0 1px 2px rgba(15, 23, 42, 0.06);
    --shadow: 0 1px 3px rgba(15, 23, 42, 0.06), 0 6px 16px rgba(15, 23, 42, 0.06);
    --shadow-lg: 0 12px 32px rgba(15, 23, 42, 0.12);
    --ring: 0 0 0 3px rgba(79, 70, 229, 0.18);
    /* 兼容旧变量 */
    --glass-bg: var(--surface);
    --glass-bg-hover: var(--surface-muted);
    --glass-border: var(--border-color);
}

/* 背景：保留自定义背景图，叠一层柔和渐变，保证内容在任何图片上都清晰 */
body {
    margin: 0;
    min-height: 100vh;
    color: var(--text-color);
    background-color: #f1f5f9;
    -webkit-font-smoothing: antialiased;
    padding: 0 20px;
}
body::before {
    content: '';
    position: fixed;
    inset: 0;
    z-index: -1;
    background:
        radial-gradient(1200px 600px at 0% 0%, rgba(99, 102, 241, 0.10), transparent 60%),
        radial-gradient(900px 500px at 100% 0%, rgba(16, 185, 129, 0.08), transparent 60%),
        linear-gradient(180deg, rgba(248, 250, 252, 0.74) 0%, rgba(241, 245, 249, 0.86) 100%);
    backdrop-filter: blur(6px);
    -webkit-backdrop-filter: blur(6px);
}
button, input, select { font-size: inherit; }
button { font-family: inherit; }

/* 顶部标题和操作按钮 */
.header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 16px;
    padding: 28px 0 8px 0;
    max-width: 1200px;
    margin: 0 auto;
    flex-wrap: wrap;
}
.header h1 {
    color: var(--text-color);
    display: flex;
    align-items: center;
    gap: 12px;
    font-size: 1.5rem;
    font-weight: 700;
    letter-spacing: -0.01em;
}
.header h1 i {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 40px;
    height: 40px;
    border-radius: 12px;
    font-size: 1.1rem;
    color: #fff;
    background: linear-gradient(135deg, #6366f1, #8b5cf6);
    box-shadow: 0 6px 16px rgba(99, 102, 241, 0.35);
}
#siteTitle { margin: 0; }
.action-buttons {
    display: flex;
    gap: 10px;
    align-items: center;
    flex-wrap: wrap;
}
.btn-group {
    display: flex;
    align-items: center;
    background-color: var(--surface-solid);
    border: 1px solid var(--border-color);
    border-radius: var(--radius-sm);
    overflow: hidden;
    box-shadow: var(--shadow-sm);
}
.action-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 7px;
    height: 38px;
    padding: 0 14px;
    border-radius: var(--radius-sm);
    border: 1px solid transparent;
    cursor: pointer;
    font-size: 0.875rem;
    font-weight: 500;
    line-height: 1;
    color: #334155;
    transition: background-color 0.15s, color 0.15s, box-shadow 0.15s, border-color 0.15s;
}
.action-btn:focus-visible { outline: none; box-shadow: var(--ring); }
.action-btn i { font-size: 0.85rem; }
.action-btn:disabled, .card-action-icon:disabled, .toast-btn:disabled { cursor: wait; opacity: 0.65; }
.notify-actions .action-btn { white-space: nowrap; padding: 0 12px; }

.ghost-btn {
    background-color: transparent;
    border: none;
    border-radius: 0;
}
.btn-group .ghost-btn + .ghost-btn { border-left: 1px solid var(--border-color); }
.ghost-btn:hover { background-color: var(--surface-muted); color: var(--text-color); }
.ghost-btn i { color: var(--text-secondary); }
.ghost-btn.del-btn:hover { background-color: #fef2f2; color: var(--danger-hover); }
.ghost-btn.del-btn:hover i { color: var(--danger); }

.add-btn {
    background-color: var(--primary);
    color: #fff;
    box-shadow: 0 1px 2px rgba(79, 70, 229, 0.3), 0 4px 12px rgba(79, 70, 229, 0.25);
}
.add-btn:hover { background-color: var(--primary-hover); }
.login-btn { background-color: var(--primary); color: #fff; }
.login-btn:hover { background-color: var(--primary-hover); }

.action-btn.icon-only {
    width: 38px;
    padding: 0;
    background-color: var(--surface-solid);
    border: 1px solid var(--border-color);
    box-shadow: var(--shadow-sm);
}
.action-btn.icon-only.logout-btn i { color: var(--text-secondary); }
.action-btn.icon-only.logout-btn:hover { background-color: #fef2f2; border-color: #fecaca; }
.action-btn.icon-only.logout-btn:hover i { color: var(--danger); }

/* 概览卡片 */
.summary-container {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    max-width: 1200px;
    margin: 0 auto;
    padding: 20px 0;
    gap: 16px;
}
.summary-card {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: 10px;
    background-color: var(--surface);
    border: 1px solid var(--border-color);
    padding: 18px 20px;
    border-radius: var(--radius-lg);
    box-shadow: var(--shadow);
    transition: transform 0.2s, box-shadow 0.2s, border-color 0.2s;
    cursor: pointer;
    overflow: hidden;
}
.summary-card::after {
    content: '';
    position: absolute;
    right: -30px;
    top: -30px;
    width: 110px;
    height: 110px;
    border-radius: 50%;
    background: var(--color);
    opacity: 0.07;
}
.summary-card:hover { transform: translateY(-2px); box-shadow: var(--shadow-lg); }
.summary-card.active {
    border-color: var(--color);
    box-shadow: 0 0 0 3px color-mix(in srgb, var(--color) 18%, transparent), var(--shadow);
}
.summary-card h3 {
    display: flex;
    align-items: center;
    gap: 10px;
    margin: 0;
    font-size: 0.875rem;
    font-weight: 500;
    color: var(--text-secondary);
}
.summary-card h3 i {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 32px;
    height: 32px;
    border-radius: 10px;
    font-size: 0.85rem;
    color: var(--color);
    background-color: color-mix(in srgb, var(--color) 12%, transparent);
}
.summary-card p {
    margin: 0;
    font-size: 2rem;
    font-weight: 700;
    line-height: 1;
    letter-spacing: -0.02em;
    color: var(--text-color);
    font-variant-numeric: tabular-nums;
}
.summary-card.active p { color: var(--color); }

/* 控制区 */
.controls-container {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 16px;
    padding: 12px 14px;
    border-radius: var(--radius-lg);
    max-width: 1200px;
    margin: 0 auto 20px auto;
    background-color: var(--surface);
    border: 1px solid var(--border-color);
    box-shadow: var(--shadow);
}
.tabs-container {
    display: flex;
    flex-wrap: wrap;
    min-width: 0;
    gap: 6px;
}
.tab-btn {
    min-height: 34px;
    overflow-wrap: anywhere;
    padding: 0 14px;
    background-color: transparent;
    cursor: pointer;
    border-radius: 999px;
    font-size: 0.85rem;
    font-weight: 500;
    color: var(--text-secondary);
    border: 1px solid transparent;
    transition: background-color 0.15s, color 0.15s;
}
.tab-btn:hover { background-color: #f1f5f9; color: var(--text-color); }
.tab-btn.active {
    background-color: var(--primary-soft);
    border-color: #c7d2fe;
    color: var(--primary);
}
.search-container,
.sort-container {
    display: flex;
    align-items: center;
    gap: 8px;
    height: 38px;
    border: 1px solid var(--border-color);
    border-radius: var(--radius-sm);
    background-color: var(--surface-solid);
    padding: 0 12px;
    transition: border-color 0.15s, box-shadow 0.15s;
}
.search-container:focus-within,
.sort-container:focus-within {
    border-color: #a5b4fc;
    box-shadow: var(--ring);
}
.search-container > i,
.sort-container > i {
    color: var(--text-muted);
    font-size: 0.85rem;
    flex-shrink: 0;
}
#searchBox {
    border: none;
    outline: none;
    padding: 0;
    font-size: 0.875rem;
    background-color: transparent;
    color: var(--text-color);
    min-width: 180px;
}
#searchBox::placeholder { color: var(--text-muted); }
#sortSelect {
    border: none;
    outline: none;
    background-color: transparent;
    font-size: 0.875rem;
    color: var(--text-color);
    cursor: pointer;
    padding: 0;
    max-width: 100%;
}

/* 域名卡片网格 */
.domain-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
    max-width: 1200px;
    margin: 0 auto;
    gap: 16px;
    padding: 0 0 20px 0;
}
.domain-card {
    background-color: var(--surface);
    padding: 18px 18px 12px 18px;
    border-radius: var(--radius-lg);
    border: 1px solid var(--border-color);
    box-shadow: var(--shadow);
    transition: transform 0.2s ease, box-shadow 0.2s ease, border-color 0.2s ease;
    display: flex;
    flex-direction: column;
    position: relative;
    overflow: hidden;
}
.domain-card::before {
    content: '';
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    height: 3px;
    background: linear-gradient(90deg, var(--status-color), color-mix(in srgb, var(--status-color) 40%, transparent));
}
.domain-card:hover {
    transform: translateY(-3px);
    border-color: color-mix(in srgb, var(--status-color) 35%, var(--border-color));
    box-shadow: var(--shadow-lg);
}
.card-header {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 8px;
    margin-bottom: 10px;
}
.card-domain {
    font-size: 1.05rem;
    font-weight: 600;
    color: var(--text-color);
    cursor: pointer;
    word-break: break-all;
    transition: color 0.15s ease;
}
.card-domain:hover { color: var(--primary); }
.muted-icon { margin: 5px auto 0 0; font-size: 0.8rem; color: var(--text-secondary); }
.card-domain-masked {
    font-size: 1.05rem;
    font-weight: 600;
    color: var(--text-secondary);
    word-break: break-all;
}
.card-status {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    flex-shrink: 0;
    padding: 3px 10px;
    border-radius: 999px;
    color: var(--status-color);
    font-size: 0.72rem;
    font-weight: 600;
    line-height: 1.5;
    white-space: nowrap;
    background-color: color-mix(in srgb, var(--status-color) 10%, transparent);
    border: 1px solid color-mix(in srgb, var(--status-color) 25%, transparent);
}
.status-dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background-color: var(--status-color);
    box-shadow: 0 0 0 3px color-mix(in srgb, var(--status-color) 20%, transparent);
    flex-shrink: 0;
}

.card-remain {
    display: flex;
    align-items: baseline;
    gap: 6px;
    margin-bottom: 14px;
}
.card-remain-value {
    font-size: 1.75rem;
    font-weight: 700;
    line-height: 1;
    color: var(--status-color);
    letter-spacing: -0.02em;
    font-variant-numeric: tabular-nums;
}
.card-remain-label {
    font-size: 0.75rem;
    color: var(--text-muted);
}
.group-tag {
    display: inline-block;
    padding: 2px 8px;
    margin: 1px 2px 1px 0;
    border-radius: 6px;
    color: var(--primary);
    font-size: 0.72rem;
    font-weight: 500;
    line-height: 1.5;
    background-color: var(--primary-soft);
    overflow-wrap: anywhere;
    max-width: 100%;
}
.group-tag.tag-ungrouped {
    background-color: #f1f5f9;
    color: var(--text-secondary);
}
.group-tags-container {
    display: inline-flex;
    max-width: 100%;
    flex-wrap: wrap;
    gap: 4px;
}
.card-info {
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding: 12px;
    border-radius: var(--radius);
    background-color: var(--surface-muted);
    border: 1px solid #f1f5f9;
}
.info-row {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 10px;
    font-size: 0.8rem;
}
.info-label {
    color: var(--text-secondary);
    flex-shrink: 0;
    display: inline-flex;
    align-items: center;
    gap: 6px;
}
.info-label i {
    font-size: 0.72rem;
    color: var(--text-muted);
    width: 12px;
    text-align: center;
}
.info-value {
    color: var(--text-color);
    text-align: right;
    word-break: break-all;
    font-variant-numeric: tabular-nums;
}
.info-value-strong { font-weight: 600; }
.card-info a {
    color: var(--primary);
    text-decoration: none;
    font-weight: 500;
}
.card-info a:hover { color: var(--primary-hover); text-decoration: underline; }
.registrar-link-icon { font-size: 0.6rem; opacity: 0.6; }

.card-groups {
    margin-top: 12px;
    min-height: 20px;
}

.card-footer {
    margin-top: auto;
    padding-top: 14px;
}
.progress-meta {
    display: flex;
    justify-content: space-between;
    font-size: 0.72rem;
    color: var(--text-secondary);
    margin-bottom: 6px;
    font-variant-numeric: tabular-nums;
}
.progress-bar-container {
    background-color: #eef2f6;
    border-radius: 999px;
    overflow: hidden;
    height: 6px;
    position: relative;
}
.progress-bar {
    height: 100%;
    border-radius: 999px;
    background: linear-gradient(90deg, color-mix(in srgb, var(--status-color) 70%, #fff), var(--status-color));
    transition: width 0.5s ease;
}

.card-actions {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-top: 12px;
    padding-top: 10px;
    border-top: 1px solid #f1f5f9;
}
.card-check-wrap {
    display: inline-flex;
    align-items: center;
    cursor: pointer;
}
.card-action-icons {
    display: flex;
    gap: 2px;
}
.card-action-icon {
    cursor: pointer;
    font-size: 0.82rem;
    width: 30px;
    height: 30px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    border-radius: 8px;
    color: var(--text-muted);
    transition: background-color 0.15s, color 0.15s;
}
.card-checkbox {
    width: 16px;
    height: 16px;
    cursor: pointer;
    accent-color: var(--primary);
    flex-shrink: 0;
}
.edit-icon:hover { color: var(--primary); background-color: var(--primary-soft); }
.whois-icon { border: none; background: transparent; }
.whois-icon:hover { color: var(--primary); background-color: var(--primary-soft); }
.renew-icon:hover { color: #059669; background-color: #ecfdf5; }
.delete-icon:hover { color: var(--danger); background-color: #fef2f2; }
.copy-icon:hover { color: #7c3aed; background-color: #f5f3ff; }

/* 分页 */
.pagination {
    display: flex;
    justify-content: center;
    align-items: center;
    gap: 6px;
    max-width: 1200px;
    margin: 0 auto;
    padding: 12px 0 20px;
}
.page-btn {
    min-width: 36px;
    height: 36px;
    padding: 0 10px;
    background-color: var(--surface-solid);
    border: 1px solid var(--border-color);
    color: var(--text-secondary);
    font-weight: 500;
    cursor: pointer;
    border-radius: var(--radius-sm);
    transition: background-color 0.15s, color 0.15s, border-color 0.15s;
}
.page-btn:hover { border-color: #c7d2fe; color: var(--primary); }
.page-btn.active {
    background-color: var(--primary);
    border-color: var(--primary);
    color: #fff;
}
.page-dots {
    padding: 0 4px;
    color: var(--text-muted);
}

/* Modal */
.modal {
    position: fixed;
    z-index: 1000;
    inset: 0;
    width: 100%;
    height: 100%;
    overflow: auto;
    background-color: rgba(15, 23, 42, 0.45);
    backdrop-filter: blur(4px);
    -webkit-backdrop-filter: blur(4px);
    display: none;
}
.modal-content {
    background: var(--surface-solid);
    margin: 5vh auto;
    padding: 24px 28px 20px;
    border: 1px solid var(--border-color);
    width: 92%;
    max-width: 520px;
    border-radius: var(--radius-lg);
    box-shadow: 0 24px 64px rgba(15, 23, 42, 0.25);
    position: relative;
    animation: toastFadeIn 0.22s ease;
}
.modal-content h2 {
    margin: 0 0 18px 0;
    font-size: 1.15rem;
    font-weight: 600;
    color: var(--text-color);
}
.close-btn {
    position: absolute;
    top: 16px;
    right: 16px;
    width: 32px;
    height: 32px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    border-radius: 8px;
    color: var(--text-muted);
    font-size: 22px;
    line-height: 1;
    cursor: pointer;
    transition: background-color 0.15s, color 0.15s;
}
.close-btn:hover,
.close-btn:focus {
    color: var(--text-color);
    background-color: #f1f5f9;
}
.modal-content label {
    display: flex;
    align-items: center;
    gap: 6px;
    margin-top: 4px;
    font-size: 0.82rem;
    font-weight: 500;
    color: #334155;
}
.modal-content label i { color: var(--text-muted); font-size: 0.78rem; width: 14px; text-align: center; }
.modal-content input[type="text"],
.modal-content input[type="date"],
.modal-content input[type="url"],
.renewal-group input[type="number"],
.renewal-group select {
    width: 100%;
    height: 40px;
    padding: 0 12px;
    margin: 6px 0 14px 0;
    display: inline-block;
    border: 1px solid var(--border-color);
    border-radius: var(--radius-sm);
    background-color: var(--surface-solid);
    color: var(--text-color);
    font-size: 0.9rem;
    outline: none;
    transition: border-color 0.15s, box-shadow 0.15s;
}
.modal-content input:focus,
.renewal-group select:focus {
    border-color: #a5b4fc;
    box-shadow: var(--ring);
}
.modal-content input::placeholder { color: var(--text-muted); }
.renewal-group { display: flex; gap: 10px; }
.renewal-group input[type="number"] { flex-grow: 1; }
.renewal-group select { width: 110px; flex-shrink: 0; cursor: pointer; }
.form-warning {
    font-size: 0.8rem;
    color: var(--warning);
    margin: -6px 0 8px 0;
    min-height: 16px;
}

/* 视图切换 */
.controls-right {
    display: flex;
    align-items: center;
    gap: 10px;
}
.view-toggle {
    display: inline-flex;
    padding: 3px;
    gap: 2px;
    background-color: #f1f5f9;
    border-radius: var(--radius-sm);
    flex-shrink: 0;
}
.view-btn {
    border: none;
    background: transparent;
    color: var(--text-secondary);
    width: 32px;
    height: 32px;
    border-radius: 6px;
    cursor: pointer;
    font-size: 0.85rem;
    line-height: 1;
    transition: background-color 0.15s, color 0.15s;
}
.view-btn:hover { color: var(--text-color); }
.view-btn.active {
    background-color: var(--surface-solid);
    color: var(--primary);
    box-shadow: var(--shadow-sm);
}

/* 极简列表视图 */
#domainList.compact-mode {
    display: block;
}
.compact-list {
    background-color: var(--surface);
    border: 1px solid var(--border-color);
    border-radius: var(--radius-lg);
    overflow: hidden;
    box-shadow: var(--shadow);
}
.compact-row {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 100px 90px 120px;
    align-items: center;
    gap: 12px;
    padding: 12px 18px;
    border-bottom: 1px solid #f1f5f9;
    font-size: 0.875rem;
}
.compact-row:last-child { border-bottom: none; }
.compact-row:not(.compact-head):hover { background-color: var(--surface-muted); }
.compact-head {
    background-color: var(--surface-muted);
    font-size: 0.72rem;
    font-weight: 600;
    color: var(--text-secondary);
    text-transform: uppercase;
    letter-spacing: 0.04em;
}
.compact-domain {
    font-weight: 600;
    color: var(--text-color);
    cursor: pointer;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}
.compact-domain:hover { color: var(--primary); }
.compact-status {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-size: 0.8rem;
    font-weight: 500;
    color: var(--status-color);
    white-space: nowrap;
}
.compact-remain {
    font-weight: 600;
    color: var(--status-color);
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
}
.compact-date {
    color: var(--text-secondary);
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
}
.empty-hint {
    text-align: center;
    padding: 48px 0;
    font-size: 0.95rem;
    color: var(--text-secondary);
    grid-column: 1 / -1;
}

/* 分组标签选择器 */
.groups-field {
    margin: 6px 0 14px 0;
}
.groups-tag-list {
    display: none;
    flex-wrap: wrap;
    gap: 6px;
    min-height: 0;
}
.groups-tag-list.has-tags {
    display: flex;
    margin-bottom: 8px;
}
.groups-tag-list .group-tag {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 3px 6px 3px 10px;
    margin: 0;
    font-size: 0.75rem;
    background-color: var(--primary-soft);
    border-radius: 6px;
    color: var(--primary);
    line-height: 1.5;
}
.group-tag-remove {
    cursor: pointer;
    font-size: 0.9rem;
    line-height: 1;
    opacity: 0.6;
    transition: opacity 0.15s;
}
.group-tag-remove:hover { opacity: 1; }
.groups-input-wrap {
    position: relative;
}
.groups-input-wrap input[type="text"] {
    margin: 0 !important;
    padding-right: 32px !important;
}
.groups-arrow, .autocomplete-arrow {
    position: absolute;
    right: 12px;
    top: 50%;
    transform: translateY(-50%);
    pointer-events: none;
    color: var(--text-muted);
    font-size: 0.7rem;
}
.groups-arrow {
    pointer-events: auto;
    cursor: pointer;
    padding: 6px;
    margin: -6px;
}
.groups-arrow:hover { color: var(--primary); }
.field-hint {
    display: block;
    margin-top: 6px;
    font-size: 0.75rem;
    color: var(--text-muted);
}

/* 注册商下拉选择器 */
.autocomplete-field {
    position: relative;
    margin: 6px 0 14px 0;
}
.autocomplete-field input[type="text"],
.autocomplete-field input[type="url"] {
    width: 100%;
    padding: 0 32px 0 12px !important;
    margin: 0 !important;
}
.autocomplete-dropdown {
    display: none;
    position: absolute;
    top: calc(100% + 4px);
    left: 0;
    right: 0;
    max-height: 180px;
    overflow-y: auto;
    padding: 4px;
    background: var(--surface-solid);
    border: 1px solid var(--border-color);
    border-radius: var(--radius-sm);
    box-shadow: var(--shadow-lg);
    z-index: 10;
}
.autocomplete-dropdown-item {
    overflow-wrap: anywhere;
    padding: 7px 10px;
    border-radius: 6px;
    cursor: pointer;
    font-size: 0.85rem;
    color: var(--text-color);
    line-height: 1.3;
    transition: background-color 0.12s;
}
.autocomplete-dropdown-item:hover {
    background-color: var(--primary-soft);
    color: var(--primary);
}

.modal-content button[type="submit"] {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    background-color: var(--primary);
    font-size: 0.95rem;
    font-weight: 600;
    color: #fff;
    height: 42px;
    margin: 8px 0 4px;
    border: none;
    cursor: pointer;
    width: 100%;
    border-radius: var(--radius-sm);
    box-shadow: 0 4px 12px rgba(79, 70, 229, 0.25);
    transition: background-color 0.15s;
}
.modal-content button[type="submit"]:hover { background-color: var(--primary-hover); }

.footer {
    color: var(--text-muted);
    font-size: 0.78rem;
    width: 100%;
    text-align: center;
    padding: 16px 0;
    margin-bottom: 12px;
}
.footer p {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    align-items: center;
    gap: 8px;
    margin: 0;
}
.footer a {
    color: var(--text-secondary);
    text-decoration: none;
    transition: color 0.15s ease;
    white-space: nowrap;
}
.footer a:hover { color: var(--primary); }

/* --- 自定义提示框（替换 alert/confirm） --- */
.toast-overlay {
    display: none;
    position: fixed;
    z-index: 2000;
    inset: 0;
    width: 100%;
    height: 100%;
    background-color: rgba(15, 23, 42, 0.45);
    backdrop-filter: blur(4px);
    -webkit-backdrop-filter: blur(4px);
    justify-content: center;
    align-items: center;
}
.toast-card {
    max-height: 92vh;
    overflow-y: auto;
    background: var(--surface-solid);
    border: 1px solid var(--border-color);
    border-radius: var(--radius-lg);
    padding: 28px 28px 22px;
    max-width: 400px;
    width: 88%;
    text-align: center;
    box-shadow: 0 24px 64px rgba(15, 23, 42, 0.25);
    animation: toastFadeIn 0.22s ease;
}
@keyframes toastFadeIn {
    from { opacity: 0; transform: scale(0.96) translateY(8px); }
    to { opacity: 1; transform: scale(1) translateY(0); }
}
.toast-icon {
    font-size: 2.6rem;
    margin-bottom: 12px;
    line-height: 1;
}
.toast-message {
    font-size: 0.95rem;
    color: #334155;
    margin-bottom: 22px;
    line-height: 1.8;
    word-break: break-word;
    white-space: pre-line;
}
.toast-actions {
    display: flex;
    gap: 10px;
    justify-content: center;
}
.toast-btn {
    flex: 1;
    max-width: 160px;
    height: 40px;
    padding: 0 20px;
    border: 1px solid transparent;
    border-radius: var(--radius-sm);
    cursor: pointer;
    font-size: 0.9rem;
    font-weight: 600;
    transition: background-color 0.15s, transform 0.1s;
}
.toast-btn:active { transform: scale(0.98); }
.toast-btn-primary {
    background-color: var(--primary);
    color: #fff;
    box-shadow: 0 4px 12px rgba(79, 70, 229, 0.25);
}
.toast-btn-primary:hover { background-color: var(--primary-hover); }
.toast-btn-cancel {
    background-color: var(--surface-solid);
    border-color: var(--border-color);
    color: #334155;
}
.toast-btn-cancel:hover { background-color: var(--surface-muted); }

/* 续费弹窗两行布局 */
.renew-line {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    margin-bottom: 16px;
    flex-wrap: wrap;
    font-size: 0.95rem;
    color: #334155;
}
.renew-line:last-child { margin-bottom: 20px; }
.renew-line #renewDomainName { font-weight: 600; color: var(--text-color); overflow-wrap: anywhere; }
.notify-option {
    display: flex;
    align-items: center;
    gap: 8px;
    cursor: pointer;
    font-size: 0.875rem;
    color: var(--text-secondary);
    margin-bottom: 8px;
}
.notify-option input { margin: 0; width: 16px; height: 16px; accent-color: var(--primary); }
.toast-card .notify-option { justify-content: center; margin-bottom: 20px; }
.renew-line input[type="number"],
.renew-line select {
    height: 40px;
    padding: 0 10px;
    border: 1px solid var(--border-color);
    border-radius: var(--radius-sm);
    font-size: 0.95rem;
    outline: none;
    background: var(--surface-solid);
}
.renew-line input[type="number"] { width: 140px; text-align: center; }
.renew-line select { width: 80px; cursor: pointer; }
.renew-line input:focus, .renew-line select:focus { border-color: #a5b4fc; box-shadow: var(--ring); }

/* --- 中等屏幕 --- */
@media (max-width: 1024px) {
    .controls-container { flex-direction: column; align-items: stretch; }
    .controls-right .search-container { flex: 1; }
    #searchBox { min-width: 0; width: 100%; }
}

/* --- 移动端 --- */
@media (max-width: 768px) {
    body { padding: 0 12px; }
    .header { padding-top: 18px; gap: 14px; }
    .header h1 { font-size: 1.25rem; }
    .header h1 i { width: 34px; height: 34px; font-size: 0.95rem; }
    .action-buttons { width: 100%; gap: 8px; }
    .action-buttons .add-btn { flex: 1 1 75%; }
    .action-buttons .logout-btn { order: 1; }
    .btn-group { flex: 1 1 40%; order: 2; }
    .notify-actions { flex-basis: 100%; }
    .btn-group .ghost-btn { flex: 1; padding: 0 8px; white-space: nowrap; }

    .summary-container { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; padding: 14px 0; }
    .summary-card { padding: 14px; gap: 8px; }
    .summary-card p { font-size: 1.6rem; }

    .controls-container { padding: 10px; margin-bottom: 14px; }
    .controls-right { width: 100%; flex-wrap: wrap; }
    .controls-right .search-container { flex: 1 1 100%; }
    .controls-right .sort-container { flex: 1; min-width: 0; }
    #sortSelect { width: 100%; }

    .domain-grid { grid-template-columns: 1fr; gap: 12px; }
    .card-remain-value { font-size: 1.5rem; }

    .compact-row {
        grid-template-columns: minmax(0, 1fr) 74px 66px;
        gap: 8px;
        padding: 10px 12px;
        font-size: 0.82rem;
    }
    .compact-date,
    .compact-head span:nth-child(4) { display: none; }

    .modal-content { margin: 4vh auto; padding: 20px 18px 16px; }
    .toast-card { padding: 22px 18px 18px; }
}
@media (max-width: 420px) {
    .action-buttons .ghost-btn { padding: 0 4px; gap: 4px; }
    .action-buttons .ghost-btn i:not(.fa-spinner) { display: none; }
}
`;
