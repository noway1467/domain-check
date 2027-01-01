import { addDurationToYMD, isPrimaryDomain, normalizeDateYMD } from '../utils.js';
import { deleteDomain, getDomain, getDomainsFromKV, saveDomain, setDomainsToKV } from '../domain-store.js';
import { sendRenewalNotification } from '../notify.js';
import { fetchDomainFromAPI } from './whois.js';

export { getDomainsFromKV, setDomainsToKV };

async function handlePostDomain(request, env) {
    const data = await request.json().catch(() => null);
    if (typeof data?.domain !== 'string' || !data.domain.trim()) {
        return Response.json({ error: '请提供域名' }, { status: 400 });
    }
    const { originalDomain, ...fields } = data;
    const domain = fields.domain;
    const renamed = originalDomain && originalDomain !== domain;
    const existing = await getDomain(env, originalDomain || domain);
    if (renamed && await getDomain(env, domain)) {
        return Response.json({ error: '域名已存在' }, { status: 409 });
    }
    if (renamed && !existing) return Response.json({ error: '原域名不存在' }, { status: 404 });
    const record = { ...existing, ...fields };
    if (typeof fields.notifyEnabled !== 'boolean') record.notifyEnabled = existing?.notifyEnabled !== false;

    if (isPrimaryDomain(domain) && !record.expirationDate) {
        const info = await fetchDomainFromAPI(env, domain);
        if (!info) return Response.json({ error: 'WHOIS 查询失败，请手动填写到期日' }, { status: 422 });
        record.registrationDate ||= info.creationDate;
        record.expirationDate = info.expiryDate;
        record.system ||= info.registrar;
        record.systemURL ||= info.registrarUrl;
    }
    if (!normalizeDateYMD(record.expirationDate) || (record.registrationDate && !normalizeDateYMD(record.registrationDate))) {
        return Response.json({ error: '请填写有效的注册日期和到期日期' }, { status: 422 });
    }
    // KV 跨键写入没有事务，先确保新记录写入成功。
    await saveDomain(env, record);
    if (renamed) await deleteDomain(env, originalDomain);
    return Response.json({ success: true, domain });
}

// 删除域名
async function handleDeleteDomain(request, env) {
    let deleteData;
    let domainsToDelete = [];
    
    try {
        deleteData = await request.json();
        if (Array.isArray(deleteData)) { // 批量删除
            domainsToDelete = deleteData.filter(d => typeof d === 'string' && d.length > 0);
        } else if (deleteData && deleteData.domain) { // 单个删除
            domainsToDelete = [deleteData.domain];
        } else {
            return new Response(JSON.stringify({ error: '无效的删除请求格式。期望 {"domain": "..."} 或 ["d1", "d2"] 数组。' }), { status: 400 });
        }

        if (domainsToDelete.length === 0) {
            return new Response(JSON.stringify({ error: '未提供有效的域名进行删除。' }), { status: 400 });
        }
    } catch (e) {
        return new Response(JSON.stringify({ error: '无效的 JSON 格式。' }), { status: 400 });
    }

    try {
        // 直接删除每个域名对应的 KV key，无需读取全量列表
        const deleteResults = await Promise.allSettled(
            domainsToDelete.map(d => deleteDomain(env, d))
        );
        const deletedCount = deleteResults.filter(r => r.status === 'fulfilled').length;
        
        if (deletedCount === 0) {
            return new Response(JSON.stringify({ success: false, message: `未找到任何要删除的域名。` }), { status: 404 });
        }
        
        return new Response(JSON.stringify({ success: true, message: `成功删除 ${deletedCount} 个域名。`, deletedCount: deletedCount }), {
            headers: { 'Content-Type': 'application/json' }
        });

    } catch (error) {
        console.error('handleDeleteDomain中的错误:', error);
        return new Response(JSON.stringify({ error: error.message }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' }
        });
    }
}

export async function renewDomain(env, { domain, duration, unit, notify = true }, source = 'manual') {
    if (typeof domain !== 'string' || !domain) return { error: '请提供域名', status: 400 };
    if (!Number.isInteger(duration) || duration < 1 || duration > 100) {
        return { error: '续费时长必须为 1 至 100 的整数', status: 400 };
    }
    if (unit !== 'year' && unit !== 'month') return { error: '续费单位必须是 year 或 month', status: 400 };
    const record = await getDomain(env, domain);
    if (!record) return { error: '未找到域名', status: 404 };
    const oldExpirationDate = record.expirationDate;
    const newExpirationDate = addDurationToYMD(oldExpirationDate, duration, unit);
    if (!newExpirationDate) return { error: '域名到期日期无效', status: 400 };
    await saveDomain(env, { ...record, expirationDate: newExpirationDate, renewalPeriod: duration, renewalUnit: unit });
    const notification = notify === false ? null : await sendRenewalNotification(env, {
        domain, oldExpirationDate, newExpirationDate, duration, unit, system: record.system, source,
    });
    return {
        success: true, domain, oldExpirationDate, newExpirationDate,
        renewedDuration: duration, renewedUnit: unit,
        notified: notification?.ok ?? false, notifyError: notification?.error ?? null,
    };
}

async function handlePatchDomain(request, env) {
    const data = await request.json().catch(() => null);
    if (!data) return Response.json({ error: '无效的 JSON 格式' }, { status: 400 });
    const result = await renewDomain(env, data);
    if (result.error) return Response.json({ error: result.error }, { status: result.status });
    return Response.json(result);
}

export async function onRequest(context) {
    const { request, env } = context;

    try {
        if (request.method === 'GET') {
            const domains = await getDomainsFromKV(env);
            return new Response(JSON.stringify(domains), {
                headers: { 'Content-Type': 'application/json' }
            });
        } 
        
        if (request.method === 'POST') {
            return await handlePostDomain(request, env); // 用于添加或编辑单个域名
        }
        
        if (request.method === 'PUT') {
            // 接收完整的新列表并替换旧列表
            let newDomains;
            try {
                newDomains = await request.json();
                if (!Array.isArray(newDomains) || newDomains.some(d => typeof d?.domain !== 'string' || !d.domain.trim())) throw new Error('输入必须是数组');
            } catch (e) {
                return new Response('无效的JSON格式或不是数组', { status: 400 });
            }
            await setDomainsToKV(env, newDomains);
            return new Response(JSON.stringify({ success: true, count: newDomains.length }), {
                headers: { 'Content-Type': 'application/json' }
            });
        }

        // 删除域名 DELETE 路由处理
        if (request.method === 'DELETE') {
            return handleDeleteDomain(request, env);
        }

        // 续费域名 PATCH 路由处理
        if (request.method === 'PATCH') {
            return await handlePatchDomain(request, env);
        }

        return new Response('Method Not Allowed', { status: 405 });
    } catch (error) {
        console.error('API Error:', error);
        return new Response(JSON.stringify({ error: error.message }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' }
        });
    }
}
