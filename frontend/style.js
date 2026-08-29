export const HTML_CSS = `

* {
    font-family: "PingFang SC", "Microsoft YaHei", "Helvetica Neue", Arial, 
                 "Apple Color Emoji", "Segoe UI Emoji", "Segoe UI Symbol", "Noto Color Emoji", 
                 sans-serif;
}

:root {
    --primary: #186db3;
    --primary-hover: #1c5a8a;
    --primary-bg-light: rgba(24, 109, 179, 0.20);
    --danger: #e74c3c;
    --danger-hover: #c0392b;
    --text-color: #333;
    --text-secondary: #555;
    --border-color: #ccc;
    --success: #1eaf5b;
    --accent: #8e44ad;
    /* 玻璃拟态：半透明白底 + 模糊，浅色和深色背景图上都能读 */
    --glass-bg: rgba(255, 255, 255, 0.55);
    --glass-bg-hover: rgba(255, 255, 255, 0.78);
    --glass-border: rgba(255, 255, 255, 0.65);
}

/* 顶部标题和操作按钮 */
.header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 16px;
    padding: 26px 0 4px 0;
    max-width: 1200px;
    margin: 0 auto;
    color: white;
    flex-wrap: wrap;
}
.header h1 {
    color: white;
    text-shadow: 0 2px 8px rgba(0, 0, 0, 0.45);
    display: flex;
    align-items: center;
    gap: 10px;
    font-size: 1.6rem;
    letter-spacing: 0.01em;
}
.header h1 i {
    font-size: 1.35rem;
    opacity: 0.9;
}
#siteTitle { margin: 0; }
.action-buttons {
    display: flex;
    gap: 8px;
    align-items: center;
    flex-wrap: wrap;
}
/* 相关按钮成组，组间留白比组内大，减少一整排按钮的杂乱感 */
.btn-group {
    display: flex;
    align-items: center;
    gap: 1px;
    background-color: var(--glass-bg);
    border: 1px solid var(--glass-border);
    border-radius: 10px;
    overflow: hidden;
    backdrop-filter: blur(10px);
    -webkit-backdrop-filter: blur(10px);
    box-shadow: 0 2px 8px rgba(17, 32, 55, 0.14);
}
.action-btn {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 9px 14px;
    border-radius: 10px;
    border: 1px solid transparent;
    cursor: pointer;
    font-size: 0.88rem;
    line-height: 1;
    color: var(--text-color);
    transition: background-color 0.2s, color 0.2s, transform 0.15s, box-shadow 0.2s;
}
.action-btn:hover { transform: translateY(-1px); }
.action-btn:active { transform: translateY(0); }

/* 次要操作：安静的玻璃底，靠图标颜色区分 */
.ghost-btn {
    background-color: transparent;
    border: none;
    border-radius: 0;
    box-shadow: none;
}
.btn-group .ghost-btn + .ghost-btn {
    box-shadow: inset 1px 0 0 rgba(17, 32, 55, 0.10);
}
.ghost-btn:hover { background-color: var(--glass-bg-hover); }
.ghost-btn.select-btn i { color: var(--accent); }
.ghost-btn.del-btn i { color: var(--danger); }
.ghost-btn.export-btn i,
.ghost-btn.import-btn i { color: var(--success); }
.ghost-btn.del-btn:hover { background-color: rgba(231, 76, 60, 0.14); color: var(--danger-hover); }

/* 主操作：唯一实心按钮，视觉重点 */
.add-btn {
    background-color: var(--primary);
    color: white;
    box-shadow: 0 3px 10px rgba(24, 109, 179, 0.4);
}
.add-btn:hover { background-color: var(--primary-hover); box-shadow: 0 5px 14px rgba(24, 109, 179, 0.45); }
.login-btn { background-color: var(--primary); color: white; }
.login-btn:hover { background-color: var(--primary-hover); }

/* 退出：只留图标，降低误点几率也省横向空间 */
.action-btn.icon-only {
    padding: 9px 11px;
    background-color: var(--glass-bg);
    border: 1px solid var(--glass-border);
    backdrop-filter: blur(10px);
    -webkit-backdrop-filter: blur(10px);
    box-shadow: 0 2px 8px rgba(17, 32, 55, 0.14);
}
.action-btn.icon-only.logout-btn i { color: var(--danger); }
.action-btn.icon-only.logout-btn:hover {
    background-color: var(--danger);
    border-color: var(--danger);
}
.action-btn.icon-only.logout-btn:hover i { color: white; }

/* 概览卡片样式 */
.summary-container {
    display: flex;
    justify-content: space-around;
    max-width: 1200px;
    margin: 0 auto;
    padding: 20px 0;
    gap: 15px;
}
.summary-card {
    background-color: rgba(255, 255, 255, 0.3);
    backdrop-filter: blur(10px);
    -webkit-backdrop-filter: blur(10px);
    border-left: 5px solid var(--color);
    padding: 15px 20px;
    border-radius: 8px;
    text-align: center;
    flex-grow: 1;
    box-shadow: 2px 4px 4px rgba(0,0,0,0.2);
    transition: transform 0.3s, box-shadow 0.3s;
    cursor: pointer;
}
.summary-card.active {
    background-color: var(--color); 
    color: white; 
    backdrop-filter: none;
    -webkit-backdrop-filter: none;
    box-shadow: 2px 4px 4px rgba(0,0,0,0.2);
    transition: all 0.3s ease;
}
.summary-card:hover { transform: translateY(-3px); box-shadow: 0 0 8px rgba(0,0,0,0.25); }
.summary-card h3 { margin: 0 0 5px 0; font-size: 1.1rem; color: var(--color); text-shadow: 0.5px 0.5px 4px rgba(255, 255, 255, 0.3); }
.summary-card.active h3 { color: white; text-shadow: 0.5px 0.5px 4px rgba(0, 0, 0, 0.6); }
.summary-card p { margin: 0; font-size: 2rem; font-weight: bold; color: var(--color); text-shadow: 1px 1px 4px rgba(255, 255, 255, 0.3); }
.summary-card.active p { color: white; text-shadow: 1px 1px 4px rgba(0, 0, 0, 0.6); }

/* 控制区分组标签和搜索 */
.controls-container {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 15px 20px;
    border-radius: 8px;
    max-width: 1160px;
    margin: 0 auto;
    background-color: rgba(255, 255, 255, 0.3);
    backdrop-filter: blur(10px);
    -webkit-backdrop-filter: blur(10px);
    box-shadow: 2px 4px 4px rgba(0,0,0,0.2);
    margin-bottom: 20px;
}
.tabs-container {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
}
.tab-btn {
    padding: 8px 14px;
    background-color: rgba(255, 255, 255, 0.45);
    backdrop-filter: blur(10px);
    -webkit-backdrop-filter: blur(10px);
    cursor: pointer;
    border-radius: 8px;
    font-size: 0.88rem;
    color: var(--text-color);
    transition: background-color 0.2s, color 0.2s;
    border: 1px solid rgba(255, 255, 255, 0.5);
}
.tab-btn:hover { background-color: rgba(255, 255, 255, 0.72); }
.tab-btn.active {
    background-color: var(--primary);
    border-color: var(--primary);
    color: white;
}
.search-container,
.sort-container {
    display: flex;
    align-items: center;
    gap: 6px;
    border: 1px solid rgba(255, 255, 255, 0.6);
    border-radius: 8px;
    background-color: rgba(255, 255, 255, 0.5);
    backdrop-filter: blur(10px);
    -webkit-backdrop-filter: blur(10px);
    padding: 5px 10px;
    transition: background-color 0.2s, border-color 0.2s;
}
.search-container:focus-within,
.sort-container:focus-within {
    background-color: rgba(255, 255, 255, 0.78);
    border-color: var(--primary);
}
.search-container > i,
.sort-container > i {
    color: #6b7684;
    font-size: 0.85rem;
    flex-shrink: 0;
}
#searchBox {
    border: none;
    outline: none;
    padding: 5px;
    font-size: 0.92rem;
    background-color: transparent;
    min-width: 0;
}
#sortSelect {
    border: none;
    outline: none;
    background-color: transparent;
    font-size: 0.88rem;
    color: var(--text-color);
    cursor: pointer;
    padding: 5px 2px;
    max-width: 100%;
}

/* 域名卡片网格 */
.domain-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
    max-width: 1200px;
    margin: 0 auto;
    gap: 18px;
    padding: 0 0 20px 0;
}
.domain-card {
    background-color: rgba(255, 255, 255, 0.72);
    backdrop-filter: blur(14px) saturate(1.2);
    -webkit-backdrop-filter: blur(14px) saturate(1.2);
    padding: 18px 18px 14px 18px;
    border-radius: 14px;
    border: 1px solid rgba(255, 255, 255, 0.6);
    box-shadow: 0 4px 16px rgba(17, 32, 55, 0.10);
    transition: transform 0.22s ease, box-shadow 0.22s ease;
    display: flex;
    flex-direction: column;
    position: relative;
    overflow: hidden;
}
/* 顶部状态色条 */
.domain-card::before {
    content: '';
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    height: 4px;
    background-color: var(--status-color);
}
.domain-card:hover {
    transform: translateY(-4px);
    box-shadow: 0 10px 28px rgba(17, 32, 55, 0.18);
}
.card-header {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 8px;
    margin-bottom: 12px;
}
.card-domain {
    font-size: 1.08rem;
    font-weight: 600;
    color: var(--text-color);
    cursor: pointer;
    word-break: break-all;
    letter-spacing: 0.01em;
    transition: color 0.2s ease;
}
.card-domain:hover { color: var(--primary); }
.card-domain-masked {
    font-size: 1.1rem;
    font-weight: bold;
    color: var(--text-secondary);
    word-break: break-all;
}
.card-status {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    flex-shrink: 0;
    padding: 3px 9px;
    border-radius: 50px;
    color: var(--status-color);
    font-size: 0.72rem;
    font-weight: 600;
    line-height: 1.5;
    white-space: nowrap;
    background-color: rgba(255, 255, 255, 0.55);
    border: 1px solid rgba(17, 32, 55, 0.12);
    background-color: color-mix(in srgb, var(--status-color) 14%, transparent);
    border-color: color-mix(in srgb, var(--status-color) 32%, transparent);
}
.status-dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background-color: var(--status-color);
    flex-shrink: 0;
}

/* 剩余天数主视觉 */
.card-remain {
    display: flex;
    align-items: baseline;
    gap: 6px;
    margin-bottom: 14px;
}
.card-remain-value {
    font-size: 1.7rem;
    font-weight: 700;
    line-height: 1;
    color: var(--status-color);
    letter-spacing: -0.02em;
}
.card-remain-label {
    font-size: 0.75rem;
    color: var(--text-secondary);
}
.group-tag {
    display: inline-block;
    padding: 2px 7px;
    margin: 1px 2px;
    border-radius: 50px;
    color: var(--primary);
    font-size: 0.72rem;
    line-height: 1.4;
    background-color: var(--primary-bg-light);
    white-space: nowrap;
}
.group-tag.tag-ungrouped {
    background-color: rgba(150, 150, 150, 0.25);
    color: var(--text-secondary);
}
.group-tags-container {
    display: inline-flex;
    flex-wrap: wrap;
    gap: 2px;
}
/* 信息行：左标签右值 */
.card-info {
    display: flex;
    flex-direction: column;
    gap: 7px;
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
    gap: 5px;
}
.info-label i {
    font-size: 0.75rem;
    opacity: 0.7;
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
    transition: color 0.2s ease;
}
.card-info a:hover { color: var(--primary-hover); text-decoration: underline; }
.registrar-link-icon { font-size: 0.62rem; opacity: 0.6; }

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
    margin-bottom: 5px;
    font-variant-numeric: tabular-nums;
}
.progress-bar-container {
    background-color: rgba(17, 32, 55, 0.10);
    border-radius: 50px;
    overflow: hidden;
    height: 6px;
    position: relative;
}
.progress-bar {
    height: 100%;
    border-radius: 50px;
    background-color: var(--status-color);
    transition: width 0.5s ease;
}

/* 卡片操作按钮区域 */
.card-actions {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-top: 12px;
    padding-top: 10px;
    border-top: 1px solid rgba(17, 32, 55, 0.08);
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
    font-size: 0.85rem;
    width: 28px;
    height: 28px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    border-radius: 7px;
    opacity: 0.75;
    transition: background-color 0.18s, opacity 0.18s, transform 0.18s;
}
.card-action-icon:hover {
    background-color: rgba(17, 32, 55, 0.08);
    opacity: 1;
    transform: translateY(-1px);
}
.card-checkbox {
    width: 18px;
    height: 18px;
    cursor: pointer;
    accent-color: var(--primary);
    flex-shrink: 0;
}
.edit-icon { color: var(--primary); }
.edit-icon:hover { color: var(--primary-hover); }
.renew-icon { color: #27ae60; }
.renew-icon:hover { color: #1e8449; }
.delete-icon { color: var(--danger); }
.delete-icon:hover { color: var(--danger-hover); }
.copy-icon { color: #8e44ad; }
.copy-icon:hover { color: #7d3c9a; }

/* 分页样式 */
.pagination {
    display: flex;
    justify-content: center;
    align-items: center;
    max-width: 1200px;
    margin: 0 auto;
    padding: 20px 0;
}
.page-btn {
    background-color: rgba(255, 255, 255, 0.3);
    backdrop-filter: blur(10px);
    -webkit-backdrop-filter: blur(10px);
    padding: 8px 12px;
    margin: 0 4px;
    cursor: pointer;
    border-radius: 8px;
}
.page-btn.active {
    background-color: var(--primary);
    color: white;
}
.page-dots {
    padding: 8px 6px;
    color: var(--text-secondary);
    font-size: 1.2rem;
}

/* Modal 样式 */
.modal {
    position: fixed;
    z-index: 1000;
    left: 0;
    top: 0;
    width: 100%;
    height: 100%;
    overflow: auto;
    background-color: rgba(0,0,0,0.4);
    display: none;
}
.modal-content {
    background: rgba(255, 255, 255, 0.85);
    backdrop-filter: blur(16px);
    -webkit-backdrop-filter: blur(16px);
    margin: 5% auto;
    padding: 20px;
    border: 1px solid rgba(255,255,255,0.3);
    width: 80%;
    max-width: 500px;
    border-radius: 8px;
    position: relative;
}
.close-btn {
    color: #aaa;
    float: right;
    font-size: 28px;
    font-weight: bold;
}
.close-btn:hover,
.close-btn:focus {
    color: #000;
    text-decoration: none;
    cursor: pointer;
}
.modal-content label { display: block; margin-top: 5px; font-weight: bold; }
.modal-content input[type="text"],
.modal-content input[type="date"],
.modal-content input[type="url"],
.renewal-group input[type="number"],
.renewal-group select {
    width: 100%;
    padding: 10px;
    margin: 5px 0 15px 0;
    display: inline-block;
    border: 1px solid var(--border-color);
    border-radius: 8px;
    box-sizing: border-box;
}
.renewal-group { display: flex; gap: 10px; }
.renewal-group input[type="number"] { flex-grow: 1; }
.renewal-group select { width: 120px; flex-shrink: 0; cursor: pointer; }
.form-warning {
    font-size: 0.85rem;
    color: #f39c12;
    margin-bottom: 10px;
    min-height: 18px;
}

/* 视图切换按钮 */
.controls-right {
    display: flex;
    align-items: center;
    gap: 10px;
}
.view-toggle {
    display: inline-flex;
    background-color: rgba(255, 255, 255, 0.55);
    border: 1px solid var(--border-color);
    border-radius: 8px;
    overflow: hidden;
    flex-shrink: 0;
}
.view-btn {
    border: none;
    background: transparent;
    color: #6b7684;
    padding: 8px 11px;
    cursor: pointer;
    font-size: 0.85rem;
    line-height: 1;
    transition: background-color 0.2s, color 0.2s;
}
.view-btn:hover {
    background-color: rgba(24, 109, 179, 0.08);
    color: var(--primary);
}
.view-btn.active {
    background-color: var(--primary);
    color: #fff;
}

/* 极简列表视图 */
#domainList.compact-mode {
    display: block;
}
.compact-list {
    background-color: rgba(255, 255, 255, 0.72);
    border: 1px solid var(--border-color);
    border-radius: 12px;
    overflow: hidden;
    backdrop-filter: blur(6px);
    -webkit-backdrop-filter: blur(6px);
}
.compact-row {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 92px 84px 112px;
    align-items: center;
    gap: 12px;
    padding: 11px 16px;
    border-bottom: 1px solid rgba(17, 32, 55, 0.07);
    font-size: 0.88rem;
}
.compact-row:last-child {
    border-bottom: none;
}
.compact-row:not(.compact-head):hover {
    background-color: rgba(24, 109, 179, 0.045);
}
.compact-head {
    background-color: rgba(17, 32, 55, 0.04);
    font-size: 0.76rem;
    font-weight: 600;
    color: #6b7684;
    letter-spacing: 0.03em;
}
.compact-domain {
    font-weight: 600;
    color: var(--text-color);
    cursor: pointer;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}
.compact-domain:hover {
    color: var(--primary);
}
.compact-status {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    font-size: 0.8rem;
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
    color: #5b6675;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
}
.empty-hint {
    text-align: center;
    font-size: 1rem;
    color: #555;
    grid-column: 1 / -1;
}

@media (max-width: 768px) {
    .controls-right {
        width: 100%;
        flex-wrap: wrap;
    }
    .controls-right .search-container {
        flex: 1 1 100%;
    }
    .controls-right .sort-container {
        flex: 1;
        min-width: 0;
    }
    #sortSelect {
        width: 100%;
    }
    /* 窄屏标题和按钮各占一行，按钮靠左对齐 */
    .header {
        gap: 12px;
    }
    .header h1 {
        font-size: 1.35rem;
    }
    .action-buttons {
        width: 100%;
    }
    /* 窄屏隐藏到期日期列，剩余天数已足够判断 */
    .compact-row {
        grid-template-columns: minmax(0, 1fr) 74px 66px;
        gap: 8px;
        padding: 10px 12px;
        font-size: 0.82rem;
    }
    .compact-date {
        display: none;
    }
}

/* 分组标签选择器 */
.groups-field {
    margin: 5px 0 15px 0;
}
.groups-tag-list {
    display: none;
    flex-wrap: wrap;
    gap: 4px;
    margin-top: 6px;
    min-height: 0;
}
.groups-tag-list.has-tags {
    display: flex;
    margin-bottom: 6px;
}
.groups-tag-list .group-tag {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 2px 6px 2px 8px;
    margin: 0;
    font-size: 0.75rem;
    background-color: var(--primary-bg-light);
    border-radius: 50px;
    color: var(--primary);
    line-height: 1.5;
}
.group-tag-remove {
    cursor: pointer;
    font-size: 0.85rem;
    line-height: 1;
    opacity: 0.8;
    transition: opacity 0.2s;
}
.group-tag-remove:hover {
    opacity: 1;
}
.groups-input-wrap {
    position: relative;
}
.groups-input-wrap input[type="text"] {
    width: 100%;
    padding: 8px 10px;
    margin: 0;
    border: 1px solid var(--border-color);
    border-radius: 6px;
    font-size: 0.9rem;
    box-sizing: border-box;
    outline: none;
}
.groups-input-wrap input[type="text"]:focus {
    border-color: var(--primary);
}
.groups-arrow, .autocomplete-arrow {
    position: absolute;
    right: 10px;
    top: 50%;
    transform: translateY(-50%);
    pointer-events: none;
    color: #999;
    font-size: 0.7rem;
}
/* 分组箭头可点击展开已有分组 */
.groups-arrow {
    pointer-events: auto;
    cursor: pointer;
    padding: 6px;
    margin: -6px;
}
.groups-arrow:hover {
    color: var(--primary);
}
.field-hint {
    display: block;
    margin-top: 5px;
    font-size: 0.75rem;
    color: #8a94a6;
}

/* 注册商下拉选择器 */
.autocomplete-field {
    position: relative;
    margin: 5px 0 15px 0;
}
.autocomplete-field input[type="text"],
.autocomplete-field input[type="url"] {
    width: 100%;
    padding: 10px 30px 10px 10px !important;
    margin: 0 !important;
    box-sizing: border-box;
}
.autocomplete-dropdown {
    display: none;
    position: absolute;
    top: 100%;
    left: 0;
    right: 0;
    max-height: 160px;
    overflow-y: auto;
    background: white;
    border: 1px solid #ddd;
    border-radius: 6px;
    box-shadow: 0 4px 12px rgba(0,0,0,0.12);
    z-index: 10;
}
.autocomplete-dropdown-item {
    padding: 6px 12px;
    cursor: pointer;
    font-size: 0.85rem;
    color: var(--text-color);
    line-height: 1.3;
    transition: background-color 0.15s;
}
.autocomplete-dropdown-item:hover {
    background-color: #e8f0fe;
    color: var(--primary);
}

.modal-content button[type="submit"] {
    background-color: var(--primary);
    font-size: 16px;
    color: white;
    padding: 10px 20px;
    margin: 8px 0;
    border: none;
    cursor: pointer;
    width: 100%;
    border-radius: 8px;
}

.footer {
    background-color: none;
    color: var(--text-color);
    font-size: 0.8rem;
    width: 100%;
    text-align: center;
    padding: 10px 0;
    margin-bottom: 20px;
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
    color: var(--text-color);
    text-decoration: none;
    transition: color 0.3s ease;
    white-space: nowrap;
}
.footer a:hover {
    color: var(--primary);
}

/* --- 自定义提示框（替换 alert/confirm） --- */
.toast-overlay {
    display: none;
    position: fixed;
    z-index: 2000;
    left: 0;
    top: 0;
    width: 100%;
    height: 100%;
    background-color: rgba(0,0,0,0.35);
    backdrop-filter: blur(4px);
    -webkit-backdrop-filter: blur(4px);
    justify-content: center;
    align-items: center;
}
.toast-card {
    background: rgba(255,255,255,0.85);
    backdrop-filter: blur(16px);
    -webkit-backdrop-filter: blur(16px);
    border: 1px solid rgba(255,255,255,0.3);
    border-radius: 8px;
    padding: 30px 35px 25px;
    max-width: 400px;
    width: 85%;
    text-align: center;
    box-shadow: 0 8px 32px rgba(0,0,0,0.18);
    animation: toastFadeIn 0.25s ease;
}
@keyframes toastFadeIn {
    from { opacity: 0; transform: scale(0.92) translateY(10px); }
    to { opacity: 1; transform: scale(1) translateY(0); }
}
.toast-icon {
    font-size: 3rem;
    margin-bottom: 12px;
    line-height: 1;
}
.toast-message {
    font-size: 1rem;
    color: var(--text-color);
    margin-bottom: 20px;
    line-height: 2;
    word-break: break-word;
    white-space: pre-line;
}
.toast-actions {
    display: flex;
    gap: 12px;
    justify-content: center;
}
.toast-btn {
    padding: 10px 28px;
    border: none;
    border-radius: 8px;
    cursor: pointer;
    font-size: 0.95rem;
    font-weight: 600;
    transition: background-color 0.2s, transform 0.1s;
}
.toast-btn:active {
    transform: scale(0.97);
}
.toast-btn-primary {
    background-color: var(--primary);
    color: white;
}
.toast-btn-primary:hover {
    background-color: var(--primary-hover);
}
.toast-btn-cancel {
    background-color: #e0e0e0;
    color: var(--text-secondary);
}
.toast-btn-cancel:hover {
    background-color: var(--border-color);
}

/* 续费弹窗两行布局 */
.renew-line {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    margin-bottom: 16px;
    flex-wrap: wrap;
    font-size: 1rem;
    color: var(--text-color);
}
.renew-line:last-child {
    margin-bottom: 20px;
}
.renew-line #renewDomainName {
    font-weight: bold;
}
.renew-line input[type="number"] {
    width: 160px;
    padding: 6px 8px;
    border: 1px solid var(--border-color);
    border-radius: 6px;
    font-size: 0.95rem;
    text-align: center;
}
.renew-line select {
    width: 80px;
    padding: 6px 8px;
    border: 1px solid var(--border-color);
    border-radius: 6px;
    font-size: 0.95rem;
    cursor: pointer;
}

/* --- 移动端优化 --- */
@media (max-width: 768px) {
    .header, .summary-container, .controls-container, .domain-grid, .pagination { max-width: 95%; margin: 0 auto; }
    .header { flex-direction: column; }
    .header h1 { font-size: 1.8rem; margin-bottom: 10px; }
    .action-buttons { width: 100%; margin-top: 10px; justify-content: center; }
    .action-btn { flex-grow: 1; text-align: center; font-size: 0.85rem; padding: 8px 10px; }

    .summary-container { flex-direction: column; padding: 12px 0; gap: 10px; }
    .summary-card { padding: 10px 15px; }
    .summary-card p { font-size: 1.5rem; }

    .controls-container { flex-direction: column; padding: 12px 0; margin-bottom: 12px; }
    .tabs-container { width: auto; padding: 0 12px; margin: 0; justify-content: center; }
    .tab-btn { flex-grow: 1; font-size: 0.9rem; }
    .search-container { width: auto; align-self: stretch; margin: 10px 12px 0 12px; padding: 5px 12px; }

    .domain-grid { grid-template-columns: repeat(auto-fill, minmax(95%, 1fr));  gap: 12px; }
    .card-header { align-items: flex-start; gap: 5px; }
    .card-status { align-self: flex-start; }
    .card-remain-value { font-size: 1.5rem; }

    .modal-content { margin: 6% auto; padding: 15px; }
    .toast-card { margin: 20px; padding: 15px; }

    .footer p { font-size: 0.7rem; gap: 6px; }
}
`;