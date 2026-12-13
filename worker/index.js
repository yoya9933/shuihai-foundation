import { departments, seedPersonnel, readPersonnel, renderPersonnel, validatePerson } from './personnel.js';
import { HttpError, currentAdmin, requireAdmin, requireSameOrigin, readJson, setup, login, logout, changePassword } from './auth.js';
import { readContent, saveContent, uploadFile, serveFile } from './content.js';
import { renderContent } from '../public/content-view.js';

const pages = __SITE_PAGES__;

function json(data, status = 200, extraHeaders = {}) {
  return Response.json(data, { status, headers: { 'Cache-Control': 'no-store', ...extraHeaders } });
}

function versionNumber(value) {
  if (!Number.isSafeInteger(value) || value < 1) throw new HttpError(400, '資料版本不正確，請重新載入。');
  return value;
}

async function api(request, env, path) {
  const db = env.DB;
  const method = request.method;
  if (!['GET', 'POST', 'PUT'].includes(method)) throw new HttpError(405, '不支援此操作。');
  if (method !== 'GET') requireSameOrigin(request, path !== '/api/admin/files');
  if (path === '/api/content' && method === 'GET') return json({ entries: await readContent(db) });

  if (path === '/api/auth/status' && method === 'GET') {
    const account = await db.prepare('SELECT id FROM admins WHERE id = 1').first();
    const admin = await currentAdmin(request, db);
    return json({ setupRequired: !account, username: admin?.username || null });
  }
  if (path === '/api/auth/setup' && method === 'POST') {
    const cookie = await setup(request, env, await readJson(request));
    return json({ ok: true }, 201, { 'Set-Cookie': cookie });
  }
  if (path === '/api/auth/login' && method === 'POST') {
    const cookie = await login(request, db, await readJson(request));
    return json({ ok: true }, 200, { 'Set-Cookie': cookie });
  }
  if (path === '/api/auth/logout' && method === 'POST') {
    const cookie = await logout(request, db);
    return json({ ok: true }, 200, { 'Set-Cookie': cookie });
  }
  if (path === '/api/personnel' && method === 'GET') {
    await seedPersonnel(db);
    return json(await readPersonnel(db));
  }

  const admin = await requireAdmin(request, db);
  if (path === '/api/admin/files' && method === 'POST') return json(await uploadFile(request, env), 201);
  if (path === '/api/admin/content' && method === 'GET') return json({ entries: await readContent(db, true) });
  if (path === '/api/admin/content' && method === 'POST') return json(await saveContent(request, db), 201);
  const contentId = path.match(/^\/api\/admin\/content\/([a-zA-Z0-9-]{1,64})$/)?.[1];
  if (contentId && method === 'PUT') return json(await saveContent(request, db, contentId));
  if (path === '/api/auth/password' && method === 'POST') {
    const cookie = await changePassword(request, db, admin, await readJson(request));
    return json({ ok: true }, 200, { 'Set-Cookie': cookie });
  }
  await seedPersonnel(db);
  if (path === '/api/admin/people' && method === 'GET') return json(await readPersonnel(db, true));
  if (path === '/api/admin/people/order' && method === 'POST') {
    const body = await readJson(request);
    if (!Object.hasOwn(departments, body.department) || !Array.isArray(body.people) || !body.people.length) {
      throw new HttpError(400, '排序資料不正確，請重新整理名單。');
    }
    const ids = new Set();
    const ordered = body.people.map(person => {
      if (!person || typeof person.id !== 'string' || !/^[a-zA-Z0-9-]{1,64}$/.test(person.id) || ids.has(person.id)) {
        throw new HttpError(400, '排序資料含有重複或無效的人員。');
      }
      ids.add(person.id);
      return { id: person.id, version: versionNumber(person.version) };
    });
    // One statement validates the complete snapshot and applies every position atomically.
    const result = await db.prepare(`
      WITH proposed AS MATERIALIZED (
        SELECT json_extract(value, '$.id') AS id, json_extract(value, '$.version') AS version,
          (CAST(key AS INTEGER) + 1) * 10 AS sort_order FROM json_each(?)
      ), eligible AS MATERIALIZED (
        SELECT (SELECT COUNT(*) FROM personnel WHERE department = ?) = ?
          AND (SELECT COUNT(*) FROM personnel p JOIN proposed r ON p.id = r.id AND p.version = r.version
            WHERE p.department = ?) = ? AS valid
      )
      UPDATE personnel SET sort_order = (SELECT sort_order FROM proposed WHERE proposed.id = personnel.id),
        version = version + 1, updated_at = ?
      WHERE department = ? AND (SELECT valid FROM eligible) = 1
      RETURNING id
    `).bind(JSON.stringify(ordered), body.department, ordered.length, body.department, ordered.length,
      new Date().toISOString(), body.department).all();
    if (result.results.length !== ordered.length) {
      throw new HttpError(409, '名單已由其他視窗更新，請重新整理後再排序。');
    }
    return json({ ok: true });
  }
  if (path === '/api/admin/people' && method === 'POST') {
    const body = await readJson(request);
    let person;
    try { person = validatePerson(body); } catch (error) { throw new HttpError(400, error.message); }
    const id = body.id;
    if (typeof id !== 'string' || !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(id)) {
      throw new HttpError(400, '新增資料識別碼不正確，請重新開啟新增人員。');
    }
    const inserted = await db.prepare(`INSERT OR IGNORE INTO personnel (id, name, department, role, sort_order, active, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)`)
      .bind(id, person.name, person.department, person.role, person.sort_order, person.active, new Date().toISOString()).run();
    if (!inserted.meta.changes) {
      const existing = await db.prepare('SELECT * FROM personnel WHERE id = ?').bind(id).first();
      if (Object.keys(person).some(key => existing[key] !== person[key])) {
        throw new HttpError(409, '此人員已新增，請重新整理名單後編輯。');
      }
    }
    return json({ id }, 201);
  }
  const personId = path.match(/^\/api\/admin\/people\/([a-zA-Z0-9-]{1,64})$/)?.[1];
  if (personId && method === 'PUT') {
    const body = await readJson(request);
    let person;
    try { person = validatePerson(body); } catch (error) { throw new HttpError(400, error.message); }
    const result = await db.prepare(`UPDATE personnel SET name = ?, department = ?, role = ?, sort_order = ?,
      active = ?, updated_at = ?, version = version + 1 WHERE id = ? AND version = ?`)
      .bind(person.name, person.department, person.role, person.sort_order, person.active, new Date().toISOString(), personId, versionNumber(body.version)).run();
    if (!result.meta.changes) throw new HttpError(409, '這筆人員資料已更新。請關閉編輯視窗並重新整理名單，再編輯最新資料。');
    return json({ ok: true });
  }
  if (path === '/api/admin/contact' && method === 'PUT') {
    const body = await readJson(request);
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    if (!name || name.length > 80) throw new HttpError(400, '請填寫 1 至 80 字的聯絡人姓名。');
    const result = await db.prepare("UPDATE site_state SET value = ?, version = version + 1 WHERE key = 'contact_name' AND version = ?")
      .bind(name, versionNumber(body.version)).run();
    if (!result.meta.changes) throw new HttpError(409, '聯絡人已更新，請重新整理後再編輯。');
    return json({ ok: true });
  }
  throw new HttpError(404, '找不到此功能。');
}

function secureResponse(response, path) {
  const headers = new Headers(response.headers);
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  headers.set('Content-Security-Policy', "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'self' https://chatgpt.com https://*.chatgpt.com");
  if (path.startsWith('/admin') || path.startsWith('/api/')) {
    headers.set('Cache-Control', 'no-store');
    headers.set('X-Robots-Tag', 'noindex, nofollow');
  }
  return new Response(response.body, { status: response.status, headers });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;
    let response;
    try {
      if (path.startsWith('/api/')) {
        response = await api(request, env, path);
      } else if (path.startsWith('/files/')) {
        if (!['GET', 'HEAD'].includes(request.method)) throw new HttpError(405, '不支援此操作。');
        response = await serveFile(request, env, path.slice(7));
      } else {
        if (!['GET', 'HEAD'].includes(request.method)) throw new HttpError(405, '不支援此操作。');
        let pagePath = path === '/' ? '/index.html' : path;
        if (!pagePath.endsWith('.html')) pagePath += '.html';
        // Existing bookmarks should land on the matching section, including extensionless links.
        if (pagePath === '/researchers.html' || pagePath === '/lecturers.html') {
          const section = pagePath === '/researchers.html' ? 'research' : 'promotion';
          return secureResponse(Response.redirect(new URL('/personnel.html#' + section, url), 302), path);
        }
        const template = pages[pagePath];
        if (template) {
          let html = template;
          if (pagePath !== '/admin.html') {
            await seedPersonnel(env.DB);
            // Include hide operations in the last-updated date without publishing inactive names.
            const directory = template.includes('<!-- personnel:directory -->');
            html = renderPersonnel(template, await readPersonnel(env.DB, directory));
            if (template.includes('<!-- content:')) html = renderContent(html, await readContent(env.DB), url.searchParams);
          }
          response = new Response(request.method === 'HEAD' ? null : html, {
            headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' },
          });
        } else {
          response = await env.ASSETS.fetch(request);
        }
      }
    } catch (error) {
      const status = error instanceof HttpError ? error.status : 503;
      if (!(error instanceof HttpError)) console.error('Website request failed', path, error.name);
      const message = error instanceof HttpError ? error.message : '服務暫時無法使用，請稍後再試。';
      response = json({ error: message }, status);
    }
    return secureResponse(response, path);
  },
};
