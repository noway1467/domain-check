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
import { handleSyncRequest, onRequest as whoisApi } from './api/whois.js';
import { handleNotifyCheck, handleNotifyTest } from './api/notify.js';
import { handleTelegramWebhook, handleWebhookSetup } from './api/telegram.js';
import { checkDomainsScheduled } from './cron.js';
import { authenticate, authCookie, handleLogin } from './auth.js';

const postRoutes = new Map([
    ['/api/notify/test', handleNotifyTest],
    ['/api/notify/check', handleNotifyCheck],
    ['/api/whois/sync', handleSyncRequest],
    ['/api/telegram/webhook-setup', handleWebhookSetup],
]);

async function handleAdminPost(handler, context) {
    const { request } = context;
    if (request.method !== 'POST') return new Response('Method Not Allowed', { status: 405 });
    const body = request.body ? await request.json().catch(() => null) : {};
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
        return Response.json({ error: '请提供 JSON 对象' }, { status: 400 });
    }
    try {
        return await handler({ ...context, body });
    } catch (error) {
        console.error('管理操作失败', error.message);
        return Response.json({ error: '操作失败，请检查 Worker 日志' }, { status: 500 });
    }
}

export default {
    async fetch(request, env, ctx) {
        const url = new URL(request.url);
        const pathname = url.pathname;
        const config = getConfig(env);
        
        if (pathname === '/telegram/webhook') return handleTelegramWebhook(request, env);

        // 登录页
        if (pathname === '/login') {
            return handleLogin(request, env, '/admin');
        }

        // 退出登录：清除登录 Cookie，跳转回首页
        if (pathname === '/logout') {
            const headers = new Headers();
            headers.set('Location', '/login');
            headers.set('Set-Cookie', authCookie(request, ''));
            return new Response(null, { status: 302, headers });
        }

        // ----- API 路由（全部需鉴权） -----
        if (pathname.startsWith('/api/')) {
            const authResponse = await authenticate(request, env);
            if (authResponse) return authResponse;
            const context = { request, env, ctx, next: () => {} };
            if (pathname === '/api/domains') return domainsApi(context);
            if (postRoutes.has(pathname)) return handleAdminPost(postRoutes.get(pathname), context);
            if (pathname.startsWith('/api/whois/')) return whoisApi(context, pathname.slice('/api/whois/'.length));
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
                {
                    days: config.days,
                    tgConfigured: Boolean(config.tgid && config.tgtoken),
                    webhookConfigured: Boolean(config.tgWebhookSecret),
                },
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
