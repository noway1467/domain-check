# 域名到期监控系统

基于 Cloudflare Worker 和 Worker KV 构建的域名到期监控仪表盘，支持自动 WHOIS 查询（含 RDAP 回退）、分组管理、到期提醒等功能。

- 界面预览

<img width="1894" height="879" alt="image" src="https://b2qq.24811213.xyz/2025-11/1763455544-image.webp" />

## 功能特性

- 🔒 **管理员访问**：所有域名数据和管理操作仅在通过密码验证的 `/admin` 页面提供
- ✅ **域名管理**：支持一级和二级域名的添加、编辑、删除、克隆
- ✅ **批量操作**：复选框多选、全选、批量删除
- 🔍 **WHOIS 自动查询**：一级域名自动获取注册和到期信息（主源 ip.sb + 备用 RDAP）
- 📊 **可视化仪表盘**：域名状态概览、进度条、分组展示
- 📋 **双视图切换**：信息卡视图，或只看域名/状态/剩余/到期的极简列表，选择自动记住
- 🔐 **密码保护**：Cookie 鉴权，7 天有效期，登录失败阶梯限流
- 💾 **KV 存储**：每个域名独立 key 存储，无并发竞态
- 💾 **数据备份**：支持数据的导出和导入
- 📱 **Telegram 通知**：定时检查并推送即将到期提醒
- 🎨 **响应式设计**：支持移动端和桌面端访问
- 🖼️ **精美模态框**：替换浏览器原生 alert/confirm，毛玻璃效果

## 🆕 更新日志

### 2025-07-04
- ✨ **新增续期功能**：域名卡片新增「续期」按钮，支持年/月续费，自动更新到期时间并记录续费周期
- 💎 **全面毛玻璃化**：所有模态框（编辑弹窗、续费弹窗、消息弹窗）统一半透明毛玻璃效果，降低透明度
- 🏷️ **分组标签系统**：域名卡片分组显示为彩色标签；编辑弹窗分组改为标签选择器（下拉选择+自定义输入+空格添加+标签删除）
- 🔽 **智能下拉选择**：注册商名称、注册商地址、注册账号 增加基于已有数据的自动补全下拉选择器
- 🔧 其他 UI 细节优化：卡片间距、标签间距、续费弹窗布局等

## 路由架构

| 路径 | 权限 | 说明 |
|------|------|------|
| `/` | 🔒 需密码 | 重定向到管理员页面 |
| `/admin` | 🔒 需密码 | 完整管理页面，显示完整域名和所有操作 |

| `/login` | 🔓 公开 | 登录页，成功后跳转 `/admin` |
| `/logout` | 🔓 公开 | 跳转回首页，不删除 Cookie |
| `/api/domains` | 🔒 全部需鉴权 | 域名 CRUD API |
| `/api/whois/<domain>` | 🔒 需密码 | WHOIS 查询 |
| `/api/config` | ❌ 已移除 | 不再提供公开配置接口 |
| `/cron` | ❌ 已移除 | 仅由 Cloudflare Cron Trigger 调用 |

## 管理页 `/admin` 特性

- 域名卡片右上角复选框，支持多选
- 「全选」按钮切换勾选/取消当前页所有卡片
- 「删除」删除所有勾选的域名
- 「克隆」按钮：以该卡片信息预填充添加表单（域名留空），快速添加同注册商域名
- 「导出」「导入」备份域名数据
- 「退出」跳回首页（Cookie 保留 7 天，下次直接进入）

## KV 存储说明

- 每个域名存储为独立 key：`domain:<域名>`
- 旧版单一 key (`DOMAIN_LIST`) 数据在首次访问时**自动迁移**到新格式
- 添加/删除/编辑均为原子操作，无读写竞态

## 部署平台：Cloudflare Workers

> [!TIP]
> 放弃在CF网页管理后台直接链接仓库部署的方式  
> 此对于kv空间绑定和定时触发器的设置完全依赖于 wrangler.toml  
> 如果 wrangler.toml 没有进行配置，则项目在重新部署后会丢失参数，导致kv空间绑定以及定时器丢失  
> 这是CF worker 链接仓库部署一直以来的bug  
> **因此，项目部署方式改为 github action，以确保相关参数配置持久化**  

### 前置条件
- 先给把本项目点个⭐，再 Fork，[点击直达](https://github.com/yutian81/domain-check/fork)
- 在 [Cloudflare](https://dash.cloudflare.com) 创建一个 KV 空间，名称随意，例如：`DOMAIN_KV`
- 创建完KV后，KV名称右侧有一串字符，就是KV的ID值，保存下来备用

### 设置仓库 action

- 点开仓库 `settings` → `Secrets and variables` → `Actions`
- 设置如下 `secrets`:
  - **CF_API_TOKEN**: 必须，需要 worker 和 kv 权限
  - **CF_KV_ID**: 必须，创建KV得到的ID值
  - **PASSWORD**: 必须，访问管理页的强密码；未设置时部署会使用不安全的默认密码 `123123`
  - **TGID**: 可选，tg机器人ID，用于发送tg通知
  - **TGTOKEN**: 可选，tg机器人token，用于发送tg通知
- 转到 `variables` 选项卡，设置以下变量:
  - **CF_ACCOUNT_ID**: 必须，CF的账户ID，**是ID不是邮箱账号**
  - **CF_CRONS**: 可选，用于定时检查域名到期情况以发送tg通知

### 运行 action

- 点击仓库 `actions` → `all workerflows` → `自动部署到 CF worker`
- 点击 `run workflow`
- 等待 action 运行，查看运行日志，点击输出的 `worker 管理后台` 链接

### 设置 CF worker

- 进入 CF worker管理后台，给项目绑定一个自定义域名
- 在 worker 的环境变量中，还可设置以下可选变量

| 变量名 | 说明 | 默认值/示例值 | 必填 |
|--------|------|--------|------|
| `DAYS` | 到期提醒天数 | `30` | ❌ |
| `SITENAME` | 网站名称 | `域名到期监控` | ❌ |
| `ICON` | 网站图标 | `https://example.com/icon.png` | ❌ |
| `BGIMG` | 背景图片 | `https://example.com/bg.png` | ❌ |
| `TGID` | tg 机器人 chat id，留空则不发通知 | `123456789` | ❌ |
| `TGTOKEN` | tg 机器人 token，留空则不发通知 | `123:ABC...` | ❌ |
| `MAX_LOGIN_ATTEMPTS` | 密码错误几次后锁定该 IP | `5` | ❌ |
| `LOCKOUT_MINUTES` | 锁定时长上限（分钟），阶梯锁定的最后一级 | `60` | ❌ |

> `TGID` 与 `TGTOKEN` 必须同时设置，缺一个就不会推送。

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

## 测试 TG 通知

部署前可在本地验证通知能否真实送达：

```bash
cp .dev.vars.example .dev.vars   # 已在 .gitignore 中，不会被提交
# 编辑 .dev.vars 填入 TGTOKEN

npm run tg:chatid   # 查询 chat id（需先给 bot 发过一句话）
# 把查到的 id 填进 .dev.vars 的 TGID

npm run tg:test     # 发送一条模拟到期提醒
```

用的是生产环境同一个 `sendtgMessage` 与 `src/cron.js` 的消息模板，收到的样式即真实通知样式。

脚本会自动识别 `HTTPS_PROXY` 等代理变量（Node 24+），国内环境无需额外配置。

## 前端开发

前端代码模块化在 `frontend/src/` 目录下：

```
frontend/
├── build.js        ← 构建脚本
├── index.js        ← HTML 模板
├── style.js        ← CSS 样式
├── script.js       ← 构建产物（不手动编辑）
└── src/
    ├── 00-config.js   — 常量和全局状态
    ├── 01-utils.js    — 工具函数（含脱敏函数）
    ├── 07-modal.js    — 自定义模态框
    ├── 02-api.js      — 数据操作
    ├── 03-ui.js       — 渲染函数
    ├── 04-form.js     — 表单逻辑
    ├── 05-filters.js  — 筛选搜索
    └── 06-init.js     — 初始化事件绑定
```

修改后运行 `node frontend/build.js` 重新生成 `script.js`。

## 本项目 API 接口

https://github.com/yutian81/domain-check/blob/main/API.md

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
