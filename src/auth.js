// src/auth.js

import { escapeCssUrl, escapeHTML, getConfig } from './utils.js';
import {
    getClientIP, checkLoginLock, recordLoginFailure, clearLoginFailures, formatRemaining,
} from './ratelimit.js';

const encoder = new TextEncoder();
const TOKEN_TTL = 7 * 86400;

export async function constantTimeEqual(left, right) {
    const digest = value => crypto.subtle.digest('SHA-256', encoder.encode(value));
    const [a, b] = await Promise.all([digest(left), digest(right)]);
    if (crypto.subtle.timingSafeEqual) return crypto.subtle.timingSafeEqual(a, b);
    // Node 的 Web Crypto 没有 Workers 的 timingSafeEqual 扩展。
    const bytesA = new Uint8Array(a);
    const bytesB = new Uint8Array(b);
    let difference = 0;
    for (let i = 0; i < bytesA.length; i++) difference |= bytesA[i] ^ bytesB[i];
    return difference === 0;
}

async function authKey(password) {
    const key = await crypto.subtle.digest('SHA-256', encoder.encode(`domain-check:auth:${password}`));
    return crypto.subtle.importKey('raw', key, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}

export async function createAuthToken(password, ttlSeconds = TOKEN_TTL) {
    const payload = `v1.${Math.floor(Date.now() / 1000) + ttlSeconds}`;
    const signature = await crypto.subtle.sign('HMAC', await authKey(password), encoder.encode(payload));
    const hex = Array.from(new Uint8Array(signature), byte => byte.toString(16).padStart(2, '0')).join('');
    return `${payload}.${hex}`;
}

export async function verifyAuthToken(token, password) {
    const match = /^v1\.(\d+)\.([0-9a-f]{64})$/.exec(token);
    if (!match || Number(match[1]) <= Math.floor(Date.now() / 1000)) return false;
    const signature = Uint8Array.from(match[2].match(/../g), hex => parseInt(hex, 16));
    return crypto.subtle.verify('HMAC', await authKey(password), signature, encoder.encode(`v1.${match[1]}`));
}

export function authCookie(request, token) {
    const secure = new URL(request.url).protocol === 'https:' ? '; Secure' : '';
    return `auth=${token}; Max-Age=${token ? TOKEN_TTL : 0}; HttpOnly; Path=/; SameSite=Lax${secure}`;
}

export async function authenticate(request, env) {
    const config = getConfig(env);
    const cookie = request.headers.get('Cookie') || '';
    const match = cookie.match(/(?:^|;)\s*auth=([^;]*)/);
    if (match && await verifyAuthToken(match[1], config.password)) return null;

    return Response.redirect(new URL('/login', request.url), 302);
}

// 登录处理逻辑（支持自定义跳转路径）
export async function handleLogin(request, env, redirectPath = '/') {
    const config = getConfig(env);
    const ip = getClientIP(request);
    const page = (opts) => new Response(
        generateLoginPage({ siteName: config.siteName, siteIcon: config.siteIcon, bgimgURL: config.bgimgURL, ...opts }),
        { headers: { 'Content-Type': 'text/html' }, status: opts.status || 200 }
    );

    if (request.method === 'GET') {
        // 锁定期内打开页面也如实告知，而不是让人白填一遍
        const lock = await checkLoginLock(env, ip, config);
        return lock.locked
            ? page({ lockedSeconds: lock.remainingSeconds, status: 429 })
            : page({});
    }

    if (request.method === 'POST') {
        const lock = await checkLoginLock(env, ip, config);
        if (lock.locked) {
            return page({ lockedSeconds: lock.remainingSeconds, status: 429 });
        }

        let password;
        try {
            const formData = await request.formData();
            password = formData.get('password');
        } catch (error) {
            return new Response('Bad Request', { status: 400 });
        }

        if (typeof password === 'string' && await constantTimeEqual(password, config.password)) {
            await clearLoginFailures(env, ip);
            const token = await createAuthToken(config.password);
            const headers = new Headers();
            headers.set('Location', redirectPath);
            headers.set('Set-Cookie', authCookie(request, token));
            return new Response(null, { status: 302, headers });
        }

        const result = await recordLoginFailure(env, ip, config, password);
        console.warn(`登录失败 IP=${ip} 第 ${result.attempts} 次${result.locked ? '，已锁定' : ''}`);
        return result.locked
            ? page({ lockedSeconds: result.remainingSeconds, status: 429 })
            : page({ showError: true, remainingAttempts: result.remainingAttempts, status: 401 });
    }

    return new Response('Method Not Allowed', { status: 405 });
}

// 生成登录页面HTML
export function generateLoginPage({
    showError = false, siteName, siteIcon, bgimgURL,
    lockedSeconds = 0, remainingAttempts = null,
} = {}) {
  const currentYear = new Date().getFullYear();
  const isLocked = lockedSeconds > 0;
  const lockedFor = isLocked ? formatRemaining(lockedSeconds) : '';
  const errorText = remainingAttempts !== null && remainingAttempts > 0
      ? `密码错误，还可尝试 ${remainingAttempts} 次`
      : '密码错误，请重试';
    return `
    <!DOCTYPE html>
    <html lang="zh-CN">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>登录 - ${escapeHTML(siteName)}</title>
      <link rel="icon" href="${escapeHTML(siteIcon)}" type="image/png">
      <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.0/css/all.min.css" />
      <style>
        * { box-sizing: border-box; }
        body, html {
          height: 100%;
          margin: 0;
        }
        body {
          padding: 16px;
          font-family: "Inter", "PingFang SC", "HarmonyOS Sans SC", "Microsoft YaHei", -apple-system, "Segoe UI", Arial, sans-serif;
          -webkit-font-smoothing: antialiased;
          background-color: #f1f5f9;
          background-image: url('${escapeCssUrl(bgimgURL)}');
          background-size: cover;
          background-position: center;
          display: flex;
          justify-content: center;
          align-items: center;
          color: #0f172a;
        }
        body::before {
          content: '';
          position: fixed;
          inset: 0;
          z-index: -1;
          background:
            radial-gradient(800px 500px at 10% 0%, rgba(99, 102, 241, 0.16), transparent 60%),
            linear-gradient(180deg, rgba(248, 250, 252, 0.70), rgba(241, 245, 249, 0.85));
          backdrop-filter: blur(8px);
          -webkit-backdrop-filter: blur(8px);
        }
        .login-container {
          background-color: rgba(255, 255, 255, 0.94);
          padding: 36px 32px 12px;
          border-radius: 20px;
          border: 1px solid #e2e8f0;
          width: 400px;
          text-align: center;
          box-shadow: 0 1px 3px rgba(15, 23, 42, 0.06), 0 24px 48px rgba(15, 23, 42, 0.12);
        }
        .login-container::before {
          content: '\\f017';
          font-family: 'Font Awesome 6 Free';
          font-weight: 900;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 56px;
          height: 56px;
          margin-bottom: 16px;
          border-radius: 16px;
          font-size: 1.5rem;
          color: #fff;
          background: linear-gradient(135deg, #6366f1, #8b5cf6);
          box-shadow: 0 8px 20px rgba(99, 102, 241, 0.35);
        }
        .logo {
          width: 80px;
          height: 80px;
          margin: 0 auto 15px;
          background-image: url('${escapeCssUrl(siteIcon)}');
          background-size: contain;
          background-repeat: no-repeat;
          background-position: center;
        }
        h1 {
          color: #0f172a;
          margin: 0 0 28px 0;
          font-size: 1.5rem;
          font-weight: 700;
          letter-spacing: -0.01em;
        }
        .input-group {
          margin-bottom: 18px;
          text-align: left;
        }
        label {
          display: block;
          margin-bottom: 8px;
          font-size: 0.85rem;
          font-weight: 500;
          color: #334155;
        }
        .input-group input {
          width: 100%;
          height: 44px;
          padding: 0 14px;
          background-color: #fff;
          border: 1px solid #e2e8f0;
          border-radius: 10px;
          font-size: 15px;
          color: #0f172a;
          transition: border-color 0.15s, box-shadow 0.15s;
        }
        .input-group input:focus {
          border-color: #a5b4fc;
          outline: none;
          box-shadow: 0 0 0 3px rgba(79, 70, 229, 0.18);
        }
        button {
          width: 100%;
          height: 44px;
          background-color: #4f46e5;
          color: white;
          border: none;
          border-radius: 10px;
          cursor: pointer;
          font-size: 15px;
          font-weight: 600;
          box-shadow: 0 4px 12px rgba(79, 70, 229, 0.3);
          transition: background-color 0.15s;
        }
        button:hover {
          background-color: #4338ca;
        }
        .error {
          color: #dc2626;
          margin-top: 14px;
          padding: 10px 12px;
          font-size: 0.875rem;
          background-color: #fef2f2;
          border: 1px solid #fecaca;
          border-radius: 10px;
          display: ${showError ? 'block' : 'none'};
        }
        .locked {
          color: #b45309;
          margin-top: 14px;
          padding: 12px;
          background-color: #fffbeb;
          border: 1px solid #fde68a;
          border-radius: 10px;
          font-size: 0.875rem;
          line-height: 1.6;
        }
        .input-group input:disabled, button:disabled {
          opacity: 0.55;
          cursor: not-allowed;
        }
        button:disabled:hover {
          background-color: #4f46e5;
        }
        .footer {
          color: #94a3b8;
          font-size: 0.78rem;
          width: 100%;
          text-align: center;
          padding: 20px 0 12px;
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
          color: #64748b;
          text-decoration: none;
          transition: color 0.15s ease;
          white-space: nowrap;
        }
        .footer a:hover {
          color: #4f46e5;
        }
        @media (max-width: 768px) {
          .footer p {
            font-size: 0.75rem;
          }
          .login-container {
            width: 100%;
            max-width: 400px;
            padding: 28px 22px 10px;
          }
        }
      </style>
    </head>
    <body>
      <div class="login-container">
        <h1>${escapeHTML(siteName)}</h1>
        <form id="loginForm" action="/login" method="POST">
          <div class="input-group">
            <label for="password">访问密码</label>
            <input type="password" id="password" name="password" required autocomplete="current-password"${isLocked ? ' disabled' : ''}>
          </div>
          <button type="submit"${isLocked ? ' disabled' : ''}>登录系统</button>
          <div id="errorMessage" class="error">${errorText}</div>
          ${isLocked ? `<div class="locked">
            <i class="fas fa-lock"></i> 失败次数过多，已暂时锁定<br>
            请在 <b id="lockCountdown">${lockedFor}</b> 后重试
          </div>` : ''}
        </form>
        <div class="footer">
          <p><span>Copyright © ${currentYear} Yutian81</span></p>
        </div>
      </div>
      ${isLocked ? `<script>
      // 锁定期内在前端拦住提交，倒计时结束前不再向 Worker 发请求。
      // 注意：这只是省掉本人的无效请求，挡不住攻击者（他们不跑这段 JS）。
      // 真正把请求挡在 Worker 之外要靠 Cloudflare WAF 速率限制规则，见 README。
      (function () {
        var remaining = ${lockedSeconds};
        var form = document.getElementById('loginForm');
        var input = document.getElementById('password');
        var btn = form.querySelector('button[type="submit"]');
        var label = document.getElementById('lockCountdown');

        form.addEventListener('submit', function (e) {
          if (remaining > 0) e.preventDefault();
        });

        function fmt(s) {
          if (s >= 3600) {
            var h = Math.floor(s / 3600), m = Math.ceil((s % 3600) / 60);
            return m > 0 ? h + ' 小时 ' + m + ' 分钟' : h + ' 小时';
          }
          if (s >= 60) {
            var mm = Math.floor(s / 60), ss = s % 60;
            return mm + ' 分 ' + (ss < 10 ? '0' : '') + ss + ' 秒';
          }
          return s + ' 秒';
        }

        var timer = setInterval(function () {
          remaining -= 1;
          if (remaining <= 0) {
            clearInterval(timer);
            label.textContent = '现在';
            input.disabled = false;
            btn.disabled = false;
            input.focus();
            var box = label.closest('.locked');
            if (box) box.innerHTML = '<i class="fas fa-unlock"></i> 锁定已解除，可以重新登录';
            return;
          }
          label.textContent = fmt(remaining);
        }, 1000);
      })();
      </script>` : ''}
    </body>
    </html>
  `;
}
