# 域名到期监控系统

基于 Cloudflare Workers 和 KV 的域名管理工具。管理页支持添加、克隆、编辑、分组、搜索、排序、批量删除和 JSON 导入导出，可在信息卡与极简列表间切换。一级域名可通过 ip.sb 查询注册信息，查询失败时自动使用 RDAP。

## 使用管理页

1. 访问站点，登录后进入 `/admin`。登录 Cookie 使用 HMAC-SHA256 签名，有效期 7 天。升级签名机制或修改密码后需重新登录。退出时清除 Cookie 并跳转到 `/login`。
2. 点击「添加」录入域名。一级域名可留空到期日自动查询，子域名需手动填写。支持 `example.com.cn`、`foo.eu.org` 等常见多段后缀及 Punycode 域名。
3. 卡片中的「续费」按现有到期日增加年数或月数，目标月份没有对应日期时取月末。此操作只修改监控记录，实际购买和付款需在注册商处完成。
4. 「同步 WHOIS」批量查询最多 10 个临期或近期过期的一级域名，卡片云下载图标可单独同步。仅在注册局到期日晚于本地记录时更新，并发送续费确认。
5. 「测试通知」推送一条示例消息。「立即检查」会先尝试同步最多 5 个临期或近期过期的一级域名，再汇总所有已过期和阈值内的域名，允许同日重复发送。

「开启到期提醒」默认勾选，关闭后卡片显示静音图标，定时任务和立即检查均跳过该域名。手动续费弹窗可独立选择「续费后发送 TG 通知」。导入 JSON 会替换域名列表，旧版 `DOMAIN_LIST` 在读取列表时自动迁移到 `domain:<域名>`，缺省的 `notifyEnabled` 按开启处理。

## 部署到 Cloudflare Workers

在 Cloudflare 创建 KV 命名空间，记录 ID。进入 GitHub 仓库的 **Settings → Secrets and variables → Actions**，按下表配置。

| 位置 | 名称 | 用途 |
| --- | --- | --- |
| Secrets | `CF_API_TOKEN`、`CF_KV_ID` | 具备 Workers 和 KV 权限的 API 令牌、KV 命名空间 ID |
| Secrets | `PASSWORD` | 管理页密码。生产环境请设为强密码，缺省沿用旧版默认值 `123123` |
| Secrets | `TGID`、`TGTOKEN` | Telegram 接收会话 ID 和 Bot Token，发送通知时两项均需配置 |
| Secrets | `TG_WEBHOOK_SECRET` | 可选，启用 Bot 命令和按钮时使用的随机密钥，限 1 至 256 位英文字母、数字、下划线和连字符 |
| Variables | `CF_ACCOUNT_ID` | Cloudflare 账户 ID |
| Variables | `CF_CRONS` | UTC Cron 表达式，默认 `0 1,13 * * *`，即北京时间 09:00 和 21:00 |
| Variables | `DAYS` | 提前提醒天数，正整数，默认 30。管理页使用同一阈值 |
| Variables | `EXPIRED_NOTIFY_DAYS` | 过期后提醒窗口，非负整数，默认 7，填 0 表示只提醒至到期当天 |
| Variables | `NOTIFY_MODE` | `schedule` 按节点提醒，`daily` 在窗口内每天提醒一次 |
| Variables | `NOTIFY_SCHEDULE` | 可选，英文逗号分隔的整数节点，负数代表过期天数 |

在 **Actions → 自动部署到 CF Worker → Run workflow** 启动部署。工作流替换 `wrangler.toml` 中的 KV 和 Cron 占位符，并把已配置的 Worker 密钥和普通变量分别传给 Wrangler。也可在 Worker 设置中配置 `SITENAME`、`ICON`、`BGIMG`、`MAX_LOGIN_ATTEMPTS` 和 `LOCKOUT_MINUTES`。Telegram 兼容旧变量 `TG_CHAT_ID` 和 `TG_BOT_TOKEN`。

## Telegram 提醒和 Bot

日期按北京时间切换。默认节点为 `30,14,7,5,3,2,1,0,-1,-3,-7`，自定义节点替换默认列表。系统纳入 `DAYS` 本身，并过滤超过提前和过期窗口的节点。每日模式和阶梯模式都只在 Telegram 成功接收汇总后写入 `notify_log:<日期>`，保存 48 小时。同一天，剩余天数相同的域名只自动提醒一次。KV 采用最终一致性，短时间内并发执行时仍可能重复。

定时任务先同步最多 5 个开启提醒且处在窗口内的一级域名。发现续费时，更新记录、推送确认并按新日期重新筛选。消息只使用域名、到期日、注册商名称及状态或续费信息。账号和后台地址仅供管理页使用。

配置 `TG_WEBHOOK_SECRET` 并部署后，在已登录的 HTTPS 管理页浏览器控制台执行以下代码注册当前站点的 Webhook。

```js
await fetch('/api/telegram/webhook-setup', { method: 'POST' }).then(response => response.json())
```

Bot 只处理 `TGID` 指定会话中的消息。配置群聊时，能在该群中向 Bot 发送命令的成员均可操作监控记录。发送 `/help` 查看命令，使用 `/list`、`/expiring` 和 `/check` 查看或检查到期情况。`/renew example.com 1y` 更新一年，`6m` 表示六个月。`/mute example.com` 关闭提醒，`/unmute example.com` 恢复。配置 Webhook 后，1 至 5 个域名的汇总按消息顺序附带续费和停提醒按钮，超出 Telegram 回调长度限制时仅发送汇总。

## 登录保护

### Worker 内置限流

同一 IP 连续输错密码达到 `MAX_LOGIN_ATTEMPTS`（默认 5 次）后锁定，锁定期内即使密码正确也不放行，
登录框与按钮置灰并显示倒计时，倒计时结束前前端不再发请求。成功登录立即清零计数。

为了不误伤本人，做了几处让步：

- **阶梯锁定**：首次只锁 1 分钟，再犯 5 分钟、15 分钟，最后才到 `LOCKOUT_MINUTES`（默认 60 分钟）。手滑输错不必等一小时
- **同一个错密码重复提交只计 1 次**：刷新重发表单、密码管理器自动填错都不会连累计数（只存密码摘要的前 8 字节，不存明文）
- **滑动窗口**：15 分钟内没有新失败，计数重新开始
- **阶梯记忆 6 小时后衰减**：很久没再犯的 IP 下次仍从最短锁定开始
- **KV 未绑定或读取故障时放行**：限流依赖 KV，宁可放行也不把自己锁在门外

失败记录以 `login_fail:<IP>` 存在 KV 中，由 TTL 自动清理。IP 取自 Cloudflare 注入的
`CF-Connecting-IP`，客户端无法伪造。

> 已知限制：KV 是最终一致的，高并发下实际放过的次数可能略多于阈值；免费版 KV 每天 1000 次写入，
> 被大规模爆破时写入配额可能先耗尽。要严格计数需改用 Durable Objects。

### Cloudflare 速率限制规则（推荐叠加）

Worker 内置限流的请求**仍然会打到 Worker**，消耗请求配额。要把请求挡在 Worker 之外，
在 Cloudflare 控制台加一条速率限制规则。

进入 **你的域名 → Security → WAF → Rate limiting rules → Create rule**：

| 字段 | 值 |
|------|-----|
| Rule name | `login-brute-force` |
| If incoming requests match | 用 **Edit expression** 填下方表达式 |
| Rate limiting characteristics | `IP` |
| Period | `10 seconds`（免费版通常只有这一档） |
| Requests per period | `5` |
| Action | `Block` |
| Duration | `1 minute`（先从短的开始） |

表达式：

```
(http.request.uri.path eq "/login" and http.request.method eq "POST")
```

只限制 POST，GET 打开登录页不受影响。真人 10 秒内只发 1 个 POST，双击最多 2 个，填 5 余量充足。

几点值得留意：

- **Duration 别一上来就设 1 小时**。边缘 Block 没有「密码正确就放行」的例外，也没有倒计时页面，
  自己触发了就是干等。先用 1 分钟观察几天
- **10 秒窗口挡不住慢速穷举**：每 10 秒发 4 个永远不触发规则。这种情况靠 Worker 的阶梯锁定兜底，
  两层互补而非重复
- 免费版规则数有限，控制台里找不到上面的字段说明规则已用满

更严格的替代方案（自己 IP 固定时）——把管理后台整体限制到白名单 IP：

```
(http.host eq "你的域名" and not ip.src in {1.2.3.4 5.6.7.8})
```

配 **Block** 动作放进 WAF custom rules，这样连登录页都打不开，比任何限流都彻底。

## 本地开发

使用 Node.js 24 和 npm。执行 `npm ci` 安装依赖。将 `.dev.vars.example` 复制为 `.dev.vars` 并填写本地配置。使用 Wrangler 时复制 `wrangler.toml` 为 `wrangler.local.toml`，替换 KV ID 和 Cron 占位符后运行 `npx wrangler dev --config wrangler.local.toml`。

- `npm run tg:chatid` 查询会话 ID。先给 Bot 发消息，在注册 Webhook 前使用此命令。
- `npm run tg:test` 和 `npm run tg:test:renewal` 分别发送示例到期提醒和续费确认。脚本使用生产通知模板，支持 Node.js 24 的环境变量代理。
- 修改 `frontend/src/` 或共用日期和域名规则 `src/domain-utils.js` 后，执行 `npm run build:frontend` 生成 `frontend/script.js`。HTML 与 CSS 模板分别位于 `frontend/index.js` 和 `frontend/style.js`。
- `npm test` 运行单元测试。接口用法见 [API 文档](API.md)。

---

## 感谢 YXVM 与 ZMTO 赞助免费服务器

<a href="https://yxvm.com/aff.php?aff=891">
  <img src="https://github.com/user-attachments/assets/33ad6d6e-e159-4840-b6a3-f1ea3faa9df9" width="48%">
</a>
<a href="https://console.zmto.com/?affid=1598">
  <img src="https://github.com/user-attachments/assets/02a0d439-0283-43fe-a028-1212412b324e" width="48%">
</a>
 
## 许可证

MIT License

## 贡献

欢迎提交 Issue 和 Pull Request！

## ⭐ Star 星星走起
[![Star History Chart](https://api.star-history.com/svg?repos=yutian81/domain-check&type=date&legend=top-left)](https://www.star-history.com/#yutian81/domain-check&type=date&legend=top-left)
