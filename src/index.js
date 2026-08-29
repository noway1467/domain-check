// src/index.js
//
// 路由架构：
//   /admin    → 管理页面（需密码鉴权，可操作）
//   /login    → 登录页（POST 成功后跳转 /admin）
//   /logout   → 清除 Cookie，跳转回 /login
//   /api/*    → 全部 API 均需鉴权

import { getConfig } from './utils.js';
import { HTML_TEMPLATE } from '../frontend/index.js';
import { onRequest as domainsApi } from './api/domains.js';
import { onRequest as whoisApi } from './api/whois.js';
import { checkDomainsScheduled } from './cron.js';
import { authenticate, handleLogin } from './auth.js';

export default {
    async fetch(request, env, ctx) {
        const url = new URL(request.url);
        const pathname = url.pathname;
        const config = getConfig(env);
        
        // ----- 公开端点（仅登录页和退出登录） -----

        // 登录页
        if (pathname === '/login') {
            return handleLogin(request, env, '/admin');
        }

        // 退出登录：清除登录 Cookie，跳转回首页
        if (pathname === '/logout') {
            const headers = new Headers();
            headers.set('Location', '/login');
            headers.set('Set-Cookie', 'auth=; Expires=Thu, 01 Jan 1970 00:00:00 GMT; HttpOnly; Path=/; Secure; SameSite=Lax');
            return new Response(null, { status: 302, headers });
        }

        // WHOIS 查询仅供已登录的管理页面使用
        if (pathname.startsWith('/api/whois/')) {
            const authResponse = await authenticate(request, env);
            if (authResponse) return authResponse;
            const context = { request, env, ctx, next: () => {} };
            const domain = pathname.replace('/api/whois/', '');
            return whoisApi(context, domain);
        }

        // ----- API 路由（全部需鉴权） -----
        if (pathname.startsWith('/api/')) {
            const authResponse = await authenticate(request, env);
            if (authResponse) return authResponse;
            const context = { request, env, ctx, next: () => {} };
            if (pathname === '/api/domains') return domainsApi(context);
            return new Response('API Not Found', { status: 404 });
        }

        // ----- 管理页面（需鉴权） -----
        if (pathname === '/' || pathname === '/admin') {
            if (pathname === '/') {
                return Response.redirect(new URL('/admin', request.url), 302);
            }
            const authResponse = await authenticate(request, env);
            if (authResponse) return authResponse;
            return new Response(HTML_TEMPLATE(
                config.siteName, config.siteIcon, config.bgimgURL,
                config.githubURL, config.blogURL, config.blogName,
            ), {
                headers: { 
                    'Content-Type': 'text/html;charset=UTF-8',
                    'Cache-Control': 'no-cache, no-store, must-revalidate'
                }
            });
        }

        return new Response('Not Found', { status: 404 });
    },

    // Cron Triggers 定时任务处理器
    async scheduled(event, env, ctx) {
        ctx.waitUntil(checkDomainsScheduled(env).catch(err => {
            console.error('定时任务执行失败:', err);
        }));
    }
};