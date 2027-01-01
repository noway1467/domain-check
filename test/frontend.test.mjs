import assert from 'node:assert/strict';
import { test } from 'node:test';
import vm from 'node:vm';
import { HTML_TEMPLATE } from '../frontend/index.js';
import { HTML_JS } from '../frontend/script.js';
import { dateIn } from './helpers.mjs';

function loadPage() {
    const elements = {};
    const context = vm.createContext({
        URL,
        window: { __APP_CONFIG__: { days: 9 }, addEventListener() {} },
        document: { getElementById(id) {
            return elements[id] ??= { style: {}, querySelectorAll: () => [], classList: { toggle() {} } };
        } },
    });
    vm.runInContext(HTML_JS, context);
    return { elements, page: context };
}

test('配置注入安全处理脚本结束标签，页面包含操作和通知开关', () => {
    const marker = '</script><script>bad()</script>';
    const html = HTML_TEMPLATE(marker, '', "https://example.test/image?a=1&b='</style>", { days: marker });
    assert.ok(html.includes('image?a=1&b=%27%3c/style%3e'));
    assert.ok(!html.includes(marker));
    assert.match(html, /\\u003c\/script>/);
    for (const id of ['testNotifyBtn', 'checkNowBtn', 'syncWhoisBtn', 'notifyEnabled', 'renewNotify']) {
        assert.ok(html.includes('id="' + id + '"'));
    }
});

test('构建脚本复用域名和日期规则，识别 Punycode，月末不溢出', () => {
    const { page, elements } = loadPage();
    for (const domain of ['xn--fsqu00a.com.cn', 'example.xn--fiqs8s', 'foo.eu.org']) {
        assert.ok(page.isValidDomainFormat(domain));
        assert.ok(page.isPrimaryDomain(domain));
    }
    for (const domain of ['-abc.com', 'a-.com', 'example.', 'a..org']) assert.ok(!page.isValidDomainFormat(domain));
    for (const [key, value] of Object.entries({ registrationDate: '2028-02-29', renewalPeriod: '1', renewalUnit: 'year' })) {
        page.document.getElementById(key).value = value;
    }
    page.calculateExpirationDate();
    assert.equal(elements.expirationDate.value, '2029-02-28');
});

test('真实 DAYS 控制状态，正常计数与筛选一致，静音图标和同步仅出现在对应卡片', () => {
    const { page, elements } = loadPage();
    page.domains = [{ domain: 'abc.com.cn', expirationDate: dateIn(10, new Date()), notifyEnabled: false },
        { domain: 'sub.abc.com.cn', expirationDate: dateIn(9, new Date()) }];
    vm.runInContext("allDomains = domains; currentStatusFilter = '正常'; applyFiltersAndSearch()", page);
    assert.match(elements.summary.innerHTML, /正常<\/h3><p>1<\/p>/);
    assert.match(elements.summary.innerHTML, /将到期<\/h3><p>1<\/p>/);
    assert.doesNotMatch(elements.domainList.innerHTML, /sub\.abc/);
    assert.match(elements.domainList.innerHTML, /fa-bell-slash/);
    assert.match(elements.domainList.innerHTML, /whois-icon/);
    assert.doesNotMatch(page.createDomainCard(page.domains[1]), /whois-icon|fa-bell-slash/);
});

test('卡片、列表、分组和下拉选项转义外部数据，注册商只允许 HTTP(S)', () => {
    const { page, elements } = loadPage();
    const value = '"<img src=x> & \'标签';
    const data = { domain: value, system: value, registerAccount: value, registrationDate: value, expirationDate: value,
        systemURL: 'javascript:alert(1)', groups: value };
    const card = page.createDomainCard(data);
    const compact = page.createCompactRow(data);
    page.document.getElementById('input').value = '';
    page.showAutocompleteDropdown('input', 'list', () => [value]);
    for (const html of [card, compact, elements.list.innerHTML]) {
        assert.doesNotMatch(html, /<img|javascript:|<a href=/);
        assert.match(html, /&quot;&lt;img src=x&gt; &amp; &#39;标签/);
    }
    for (const url of ['data:text/html,x', 'javascript:alert(1)', '//abc.com', '/x']) assert.equal(page.sanitizeUrl(url), '');
    assert.equal(page.sanitizeUrl('https://example.com/'), 'https://example.com/');
    assert.equal(page.sanitizeUrl('http://example.com/'), 'http://example.com/');
});
