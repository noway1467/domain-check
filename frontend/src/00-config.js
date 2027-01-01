// 00-config.js — 常量和全局变量

const DOMAINS_API = '/api/domains';
const ITEMS_PER_PAGE = 12; // 每页12个域名信息卡
// 保留分组名：由系统自动计算，不能作为自定义标签使用
const RESERVED_GROUPS = ['全部', '一级域名', '二级域名', '未分组'];
let allDomains = []; // 存储所有域名数据
let currentFilteredDomains = []; // 存储当前过滤和搜索后的数据
let currentPage = 1; // 默认显示第一页
let currentGroup = '全部'; // 默认激活的分组
let currentSearchTerm = ''; // 搜索框默认为空
let currentStatusFilter = ''; // 概览信息卡默认为空
const globalConfig = { daysThreshold: window.__APP_CONFIG__?.days ?? 30 };
let lastOperatedDomain = null; // 存储最近操作的域名，用于临时置顶
const VIEW_STORAGE_KEY = 'domainViewMode';
// 视图模式：card=信息卡，compact=极简列表（只看域名/状态/剩余/到期）
let currentViewMode = 'card';

const SORT_STORAGE_KEY = 'domainSortMode';
// 排序方式。status=默认（按状态分档，已到期在前），expiry-asc=最快到期在前
const SORT_MODES = ['status', 'expiry-asc', 'expiry-desc', 'domain-asc'];
let currentSortMode = 'status';
