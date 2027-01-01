# API 接口

所有路径相对于 Worker 站点。`GET /` 跳转到 `/admin`。`/admin` 和全部 `/api/*` 请求都要求有效的 `auth` Cookie，未通过认证时返回 `302` 并跳转到 `/login`。以下请求体除登录表单外均为 JSON，错误说明通常位于 `error` 字段。

## 登录与退出

- `GET /login` 显示登录表单。`POST /login` 接收表单字段 `password`，验证通过后返回 `302`、`Location: /admin` 和 `Set-Cookie`。密码错误返回 `401`，登录锁定返回 `429`。
- Cookie 格式为 `auth=v1.<到期时间戳>.<HMAC-SHA256 十六进制签名>`，有效期 7 天，设置 `HttpOnly`、`SameSite=Lax`、`Path=/`，HTTPS 请求额外设置 `Secure`。修改密码会使已有令牌失效。
- `GET /logout` 清除登录 Cookie 并返回 `302` 跳转到 `/login`。

可在已登录的管理页使用同源请求。以下示例获取到期日并按月续费。

```js
const domains = await fetch('/api/domains').then(response => response.json())
const renewal = await fetch('/api/domains', {
  method: 'PATCH',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ domain: 'example.com', duration: 1, unit: 'month', notify: true })
}).then(response => response.json())
```

## 域名管理

### GET /api/domains

返回域名数组。旧版 `DOMAIN_LIST` 会在读取时迁移，缺省 `notifyEnabled` 视为 `true`。日期格式为 `YYYY-MM-DD`，ISO 日期保留原始日历日。

```json
[
  {
    "domain": "example.com",
    "registrationDate": "2025-01-31",
    "expirationDate": "2026-01-31",
    "system": "Example Registrar",
    "systemURL": "https://example.com/",
    "registerAccount": "",
    "groups": "主要, 开发",
    "renewalPeriod": 1,
    "renewalUnit": "year",
    "notifyEnabled": true
  }
]
```

### POST /api/domains

请求体为一个域名对象。`domain` 必填，同名记录以提交的字段更新。编辑改名时另传 `originalDomain`。未传 `notifyEnabled` 时保留原开关，新记录默认开启。一级域名缺少到期日时自动查询 WHOIS，必要时回退 RDAP。

```json
{"originalDomain":"example.com","domain":"example.com.cn","notifyEnabled":false}
```

成功返回 `{"success":true,"domain":"example.com.cn"}`。原域名不存在返回 `404`，目标域名已存在返回 `409`，日期无效或无法自动获取到期日返回 `422`。写入新键成功后才删除原键。

### PATCH /api/domains

请求体为 `{"domain":"example.com","duration":1,"unit":"month","notify":true}`。`duration` 为 1 至 100 的 JSON 整数，`unit` 为 `year` 或 `month`。从原到期日增加时长，遇月末截断至目标月最后一天。参数或原到期日无效返回 `400`，域名不存在返回 `404`。

```json
{
  "success": true,
  "domain": "example.com",
  "oldExpirationDate": "2026-01-31",
  "newExpirationDate": "2026-02-28",
  "renewedDuration": 1,
  "renewedUnit": "month",
  "notified": true,
  "notifyError": null
}
```

保存成功后默认发送 Telegram 续费确认。`notify: false` 时 `notified` 为 `false` 且 `notifyError` 为 `null`。推送失败或配置缺失时 `notifyError` 包含原因，`success: true` 表明到期日已更新。重复提交将再次累加时长。续费操作仅更新监控记录。

### PUT /api/domains

接收域名数组并替换整个列表，空数组清空列表。成功返回 `{"success":true,"count":2}`，格式无效返回 `400`。

### DELETE /api/domains

接收 `{"domain":"example.com"}` 或 `["a.com","b.com"]`。成功示例为 `{"success":true,"message":"成功删除 2 个域名。","deletedCount":2}`，计数表示 KV 已完成的删除请求数。

## WHOIS

### GET /api/whois/<domain>

查询单个一级域名，依次尝试 ip.sb 和 RDAP。非法域名层级返回 `400`，未查到有效到期日返回 `404`。缺失的日期为 `null`。

```json
{
  "success": true,
  "data": {
    "domain": "example.com",
    "creationDate": "2020-01-31",
    "updatedDate": "2026-01-01",
    "expiryDate": "2027-01-31",
    "registrar": "Example Registrar, Inc.",
    "registrarUrl": "https://example.com/",
    "nameServers": ["ns1.example.com"]
  }
}
```

### POST /api/whois/sync

传 `{"domain":"example.com"}` 同步已保存的单个一级域名，或传 `{"scope":"expiring","maxCount":10,"notifyOnRenewed":true}` 批量同步。`scope` 默认为 `expiring`，包括提前和近期过期窗口，`all` 选择全部一级域名。单次最多 10 个，`maxCount` 可指定更小的正整数。`notifyOnRenewed: false` 关闭本次续费确认。手动同步可查询已静音的记录。

只在到期日严格延后时更新 KV，并补全缺失的注册日期和注册商名称。返回 `success`、查询数量 `checked`、更新数量 `updated`、`renewedDomains` 和 `errors`。单条失败会在 `errors` 中记录 `domain` 和 `error`，其他域名继续处理。`renewedDomains` 中每项包含 `domain`、`oldExpirationDate`、`newExpirationDate`、`system`、`notified` 和 `notifyError`。

## 通知管理

以下 POST 接口接受 JSON 对象，省略请求体时使用默认选项。

### POST /api/notify/test

`{"type":"expiry"}` 发送到期示例，`{"type":"renewal"}` 发送续费示例，默认 `expiry`。成功时返回 `{"success":true,"ok":true,"configured":true,"error":null}`。缺少 Telegram 配置时 `configured` 和 `ok` 均为 `false`，推送失败时查看 `error`。类型非法返回 `400`。

### POST /api/notify/check

立即检查。默认先同步最多 5 个临期或近期过期且开启提醒的一级域名，传 `{"syncWhois":false}` 可跳过查询。手动检查跳过阶梯、过期窗口下限和当日防重，包含剩余天数小于等于 `DAYS` 的所有启用提醒记录。成功推送后仍记录当天已发的域名和剩余天数。

```json
{
  "ok": true,
  "sent": true,
  "error": null,
  "todayYMD": "2026-01-31",
  "expiringDomains": [
    {"domain":"example.com","expirationDate":"2026-01-31","daysRemaining":0,"system":"Example Registrar"}
  ],
  "renewedDomains": [],
  "skippedCount": 0
}
```

`sent` 表示到期汇总已送达 Telegram API。没有待提醒域名时 `ok` 为 `true`、`sent` 为 `false`。`skippedCount` 为未进入汇总的记录数。续费确认的发送状态按项记录在 `renewedDomains` 中。

### POST /api/telegram/webhook-setup

需配置 `TGTOKEN` 和 `TG_WEBHOOK_SECRET`。使用当前请求的 origin 加 `/telegram/webhook` 调用 Telegram `setWebhook`，同时传递 `secret_token`。成功返回 `{"success":true,"error":null}`，缺少配置返回 `400`，Telegram 拒绝注册返回 `502`。请从对外可访问的 HTTPS 站点发起请求。

## POST /telegram/webhook

Telegram 专用回调，使用请求头 `X-Telegram-Bot-Api-Secret-Token` 鉴权。未配置密钥返回 `404`，密钥错误返回 `403`。仅处理 `message.chat.id` 或 `callback_query.message.chat.id` 与 `TGID` 一致的更新，其他会话返回 `200` 并忽略。

| 命令或回调 | 行为 |
| --- | --- |
| `/start`、`/help` | 查看命令帮助 |
| `/list` | 查看全部域名、到期日和静音标记 |
| `/expiring` | 查看开启提醒且处于提醒窗口内的域名 |
| `/check` | 触发与管理页相同的立即检查 |
| `/renew example.com [1y]` | 默认续费一年，也可传 `6m` 表示六个月 |
| `/mute example.com`、`/unmute example.com` | 关闭、开启该域名的到期提醒 |
| `renew1y:<domain>`、`mute:<domain>` | 续费一年或关闭提醒，通过 `answerCallbackQuery` 返回操作结果 |

汇总按已过期、紧急到期和即将到期排序。按钮行与域名顺序一致。通知和 Bot 回复中的动态内容按 HTML 转义，注册账号和后台地址仅用于管理页。
