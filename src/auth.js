// src/auth.js

import { getConfig } from './utils.js';
import {
    getClientIP, checkLoginLock, recordLoginFailure, clearLoginFailures, formatRemaining,
} from './ratelimit.js';

// 认证逻辑
export async function authenticate(request, env) {
    const config = getConfig(env);
    const cookie = request.headers.get('Cookie') || '';
    const match = cookie.match(/(?:^|;)\s*auth=([^;]*)/);
    let authToken = null;
    if (match) {
        try {
            authToken = decodeURIComponent(match[1]);
        } catch {
            authToken = null;
        }
    }
    const isAuthenticated = authToken === config.password;
    if (isAuthenticated) return null;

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

        if (password === config.password) {
            await clearLoginFailures(env, ip);
            const expires = new Date();
            expires.setDate(expires.getDate() + 7);
            const headers = new Headers();
            headers.set('Location', redirectPath);
            headers.set('Set-Cookie', `auth=${encodeURIComponent(password)}; Expires=${expires.toUTCString()}; HttpOnly; Path=/; Secure; SameSite=Lax`);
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
      <title>登录 - ${siteName}</title>
      <link rel="icon" href="${siteIcon}" type="image/png">
      <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.0/css/all.min.css" />
      <style>
        body, html {
          height: 100%;
          margin: 0;
          padding: 10px;
          font-family: Arial, sans-serif;
          background-image: url('${bgimgURL}');
          background-position: center;
          display: flex;
          justify-content: center;
          align-items: center;
        }
        .login-container {
          background-color: rgba(255, 255, 255, 0.3);
          padding: 25px 25px 10px 25px;
          border-radius: 8px;
          box-shadow: 0 4px 15px rgba(0,0,0,0.15);
          width: 400px;
          text-align: center;
          backdrop-filter: blur(10px);
          -webkit-backdrop-filter: blur(10px);
          box-shadow: 
            0 4px 15px rgba(0,0,0,0.15),
            inset 0 0 10px rgba(255,255,255,0.1);
        }
        .logo {
          width: 80px;
          height: 80px;
          margin: 0 auto 15px;
          background-image: url('${siteIcon}');
          background-size: contain;
          background-repeat: no-repeat;
          background-position: center;
        }
        h1 {
          color: #186db3;
          margin: 0 0 20px 0;
          font-size: 1.8rem;
        }
        .input-group {
          margin-bottom: 20px;
          text-align: left;
        }
        label {
          display: block;
          margin-bottom: 8px;
          font-weight: bold;
          color: #333;
        }
        input[type="password"] {
          width: 100%;
          padding: 12px;
          background-color: rgba(255, 255, 255, 0.35);
          border: 1px solid #ddd;
          border-radius: 8px;
          box-sizing: border-box;
          font-size: 16px;
          transition: border-color 0.3s;
        }
        input[type="password"]:focus {
          border-color: #186db3;
          outline: none;
          box-shadow: 0 0 0 2px rgba(37, 115, 179, 0.2);
        }
        button {
          width: 100%;
          padding: 12px;
          background-color: #186db3;
          color: white;
          border: none;
          border-radius: 8px;
          cursor: pointer;
          font-size: 16px;
          font-weight: bold;
          transition: background-color 0.3s;
        }
        button:hover {
          background-color: #1c5a8a;
        }
        .error {
          color: #e74c3c;
          margin-top: 15px;
          padding: 10px;
          background-color: rgba(231, 76, 60, 0.1);
          border-radius: 4px;
          display: ${showError ? 'block' : 'none'};
        }
        .locked {
          color: #b3541e;
          margin-top: 15px;
          padding: 12px;
          background-color: rgba(231, 126, 34, 0.12);
          border-radius: 6px;
          font-size: 0.9rem;
          line-height: 1.6;
        }
        input[type="password"]:disabled, button:disabled {
          opacity: 0.55;
          cursor: not-allowed;
        }
        button:disabled:hover {
          background-color: #186db3;
        }
        .footer {
          background-color: none;
          color: #333333;
          font-size: 0.8rem;
          width: 100%;
          text-align: center;
          padding: 16px 0;
          margin-top: 10px;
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
          color: #333333;
          text-decoration: none;
          transition: color 0.3s ease;
          white-space: nowrap;
        }
        .footer a:hover {
          color: #186db3;
        }
        @media (max-width: 768px) {
          .footer p {
            line-height: 0.9;
            font-size: 0.75rem;
          }
          .login-container {
            width: 90%;
          }
        }
      </style>
    </head>
    <body>
      <div class="login-container">
        <h1>${siteName}</h1>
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