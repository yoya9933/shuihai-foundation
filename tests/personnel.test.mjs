import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { Miniflare, convertV4MiniflareOptions } from 'miniflare';
import { validatePerson } from '../worker/personnel.js';

test('personnel validation rejects invalid values', () => {
  const valid = { name: '測試人員', department: 'research', role: '研究員', sort_order: 10, active: true };
  assert.equal(validatePerson(valid).active, 1);
  for (const change of [{ name: '' }, { department: '__proto__' }, { sort_order: -1 }, { sort_order: 0.5 }, { active: 'true' }]) {
    assert.throws(() => validatePerson({ ...valid, ...change }));
  }
});

test('administration and public pages use persisted, protected personnel records', async () => {
  const mf = new Miniflare(convertV4MiniflareOptions({
    modules: true,
    scriptPath: 'dist/server/index.js',
    compatibilityDate: '2026-12-01',
    d1Databases: ['DB'],
    bindings: { ADMIN_SETUP_TOKEN: 'local-test-setup-code' },
    assets: { directory: 'dist/client', binding: 'ASSETS', run_worker_first: true, routerConfig: { has_user_worker: true } },
  }));
  try {
    const db = await mf.getD1Database('DB');
    for (const file of (await readdir('drizzle')).filter(name => name.endsWith('.sql')).sort()) {
      const migration = await readFile(`drizzle/${file}`, 'utf8');
      for (const statement of migration.split('--> statement-breakpoint')) await db.prepare(statement.trim()).run();
    }
    const origin = 'https://foundation.test';
    let cookie = '';
    const request = (path, method = 'GET', body, options = {}) => mf.dispatchFetch(origin + path, {
      method,
      headers: {
        Origin: origin, 'Content-Type': 'application/json', 'X-Requested-With': 'ShuihaiAdmin',
        Cookie: cookie, 'CF-Connecting-IP': '127.0.0.1', ...options,
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const loginBody = { username: 'siteadmin', password: 'local-test-password-2026' };
    let response = await request('/api/admin/people');
    assert.equal(response.status, 401, await response.clone().text());
    assert.equal((await request('/api/admin/people', 'POST', {})).status, 401);
    const directory = await (await request('/personnel.html')).text();
    assert.doesNotMatch(directory, /<table|基金會職稱與人員名單|郭晉安博士|researchers\.html|lecturers\.html/);
    assert.match(directory, /<dt>研究員<\/dt><dd>郭晉安、吳嘉文<\/dd>/);
    assert.ok(directory.includes('<dt>資深研究員</dt><dd>周乃昉、呂珍謀</dd></div><div><dt>研究員</dt>'));
    assert.ok(directory.includes('<dt>副研究員</dt><dd>李亮承</dd>'));
    const adminRow = '<dt>組長</dt><dd>盧貞君</dd>';
    assert.ok(directory.includes(adminRow));
    // Simulate upgrading the existing directory, then check repeat visits.
    await db.prepare("UPDATE personnel SET role = '組員' WHERE id = 'administration-1'").run();
    await db.prepare("UPDATE site_state SET value = '2' WHERE key = 'personnel_seeded'").run();
    const upgraded = await (await request('/personnel.html')).text();
    assert.ok(upgraded.includes(adminRow));
    assert.ok(!upgraded.includes('<dt>組員</dt><dd>盧貞君</dd>'));
    const organization = await (await request('/organization.html')).text();
    assert.ok(organization.includes('組長、宣導講師'));
    assert.ok(organization.includes('<h3>行政組</h3><p>組長</p>'));
    assert.equal(await db.prepare("SELECT value FROM site_state WHERE key = 'personnel_seeded'").first('value'), '3');
    assert.equal(await db.prepare("SELECT version FROM personnel WHERE id = 'administration-1'").first('version'), 2);
    assert.ok(organization.includes('資深研究員、研究員、副研究員'));
    const sectionHtml = (html, section) => html.split('id="' + section + '"')[1].split('</section>')[0];
    for (const [oldPage, section] of [['researchers', 'research'], ['lecturers', 'promotion']]) {
      assert.ok(sectionHtml(directory, section).includes('personnel-list'));
      for (const suffix of ['', '.html']) {
        const redirect = await mf.dispatchFetch(origin + '/' + oldPage + suffix, { redirect: 'manual' });
        assert.equal(redirect.status, 302);
        assert.equal(redirect.headers.get('Location'), origin + '/personnel.html#' + section);
      }
    }
    assert.match(directory, /<dt>組長<\/dt><dd>陳憲宗、陳佳琳<\/dd>/);
    assert.match(directory, /<dt>北區講師<\/dt><dd>郭秀吉（兼）<\/dd>/);
    assert.match(directory, /最後更新.*<time datetime="/);
    response = await request('/api/auth/status');
    assert.equal((await response.json()).setupRequired, true);
    response = await request('/api/auth/setup', 'POST', { ...loginBody, setupCode: 'wrong' });
    assert.equal(response.status, 403);
    response = await request('/api/auth/setup', 'POST', { ...loginBody, setupCode: 'local-test-setup-code' });
    assert.equal(response.status, 201, await response.clone().text());
    const setCookie = response.headers.get('Set-Cookie');
    assert.match(setCookie, /HttpOnly/);
    assert.match(setCookie, /Secure/);
    assert.match(setCookie, /SameSite=Strict/);
    cookie = setCookie.split(';')[0];
    assert.match(cookie, /^__Host-/);
    response = await request('/api/auth/setup', 'POST', { ...loginBody, setupCode: 'local-test-setup-code' });
    assert.equal(response.status, 409);
    const initial = await (await request('/api/admin/people')).json();
    assert.equal(initial.people.length, 20);
    assert.equal(initial.people.filter(person => person.department === 'research').length, 11);

    const body = { id: crypto.randomUUID(), name: '<script>測試人員</script>', department: 'research', role: '副研究員', sort_order: 5, active: true };
    response = await request('/api/admin/people', 'POST', body, { Origin: 'https://attacker.test' });
    assert.equal(response.status, 403);
    response = await request('/api/admin/people', 'POST', body, { 'X-Requested-With': '' });
    assert.equal(response.status, 403);
    response = await request('/api/admin/people', 'POST', body);
    assert.equal(response.status, 201);
    response = await request('/api/admin/people', 'POST', body);
    assert.equal(response.status, 201);
    let data = await (await request('/api/admin/people')).json();
    assert.equal(data.people.length, 21, 'retries must not duplicate people');
    let person = data.people.find(item => item.id === body.id);
    for (const path of ['/personnel.html', '/personnel']) {
      response = await request(path);
      const html = await response.text();
      assert.equal(response.status, 200);
      assert.ok(html.includes('&lt;script&gt;測試人員&lt;/script&gt;'));
      assert.ok(!html.includes('<script>測試人員</script>'));
      assert.ok(!html.includes('<!-- /personnel -->'), 'rendering must not leave nested placeholders');
      assert.equal(response.headers.get('Cache-Control'), 'no-store');
    }
    const update = { ...body, name: '調整後姓名', department: 'lecturers', role: '北區', version: person.version };
    response = await request(`/api/admin/people/${person.id}`, 'PUT', update);
    assert.equal(response.status, 200);
    response = await request(`/api/admin/people/${person.id}`, 'PUT', update);
    assert.equal(response.status, 409, 'stale updates must not overwrite changes');
    assert.ok(sectionHtml(await (await request('/personnel.html')).text(), 'promotion').includes('調整後姓名'));
    assert.ok(!sectionHtml(await (await request('/personnel.html')).text(), 'research').includes('調整後姓名'));
    response = await request(`/api/admin/people/${person.id}`, 'PUT', { ...update, version: 2, active: false });
    assert.equal(response.status, 200);
    assert.ok(!(await (await request('/personnel.html')).text()).includes('調整後姓名'));
    assert.ok(!(await (await request('/api/personnel')).json()).people.some(item => item.id === person.id));
    response = await request(`/api/admin/people/${person.id}`, 'PUT', { ...update, version: 3, active: true });
    assert.equal(response.status, 200);
    assert.ok(sectionHtml(await (await request('/personnel.html')).text(), 'promotion').includes('調整後姓名'));

    response = await request('/api/admin/contact', 'PUT', { name: '新聯絡人', version: initial.contact.version });
    assert.equal(response.status, 200);
    for (const page of ['index', 'about', 'organization', 'personnel', 'scholarships', 'downloads', 'contact', 'charter', 'announcements']) {
      const html = await (await request(`/${page}.html`)).text();
      assert.equal(html.split('新聯絡人').length, 2, `${page} has one updated contact`);
      assert.equal(html.split('tel:+88662757575,63250,30').length, 2);
      assert.doesNotMatch(html, /網站管理|admin\.html|<!-- site:|©\s*\d{4}\s*水海基金會/);
      const nav = html.split('id="primary-links">')[1].split('</div>')[0];
      assert.deepEqual([...nav.matchAll(/<a href="([^"]+)"/g)].map(match => match[1]),
        ['index.html', 'about.html', 'scholarships.html', 'announcements.html', 'downloads.html', 'contact.html']);
      assert.ok(!html.includes('personnel:contact'));
    }
    const charter = await (await request('/charter.html')).text();
    assert.ok(charter.includes('assets/charter/organization-charter.png'));
    assert.ok(!charter.includes(' download'));
    for (const path of ['/styles.css', '/admin.js', '/assets/charter/organization-charter.png', '/assets/documents/基金會章程.pdf']) {
      response = await request(path);
      assert.equal(response.status, 200, path);
    }

    const beforeOrder = (await (await request('/api/admin/people')).json()).people.filter(item => item.department === 'research');
    const reordered = [...beforeOrder];
    [reordered[0], reordered[1]] = [reordered[1], reordered[0]];
    const orderBody = { department: 'research', people: reordered.map(item => ({ id: item.id, version: item.version })) };
    response = await request('/api/admin/people/order', 'POST', orderBody);
    assert.equal(response.status, 200, await response.clone().text());
    assert.ok((await (await request('/personnel.html')).text()).includes('呂珍謀、周乃昉'));
    response = await request('/api/admin/people/order', 'POST', orderBody);
    assert.equal(response.status, 409, 'a stale ordering must not partially change the list');
    const afterOrder = (await (await request('/api/admin/people')).json()).people.filter(item => item.department === 'research');
    assert.deepEqual(afterOrder.map(item => item.id), reordered.map(item => item.id));
    assert.ok(afterOrder.every(item => item.version === 2));
    response = await request('/api/admin/people/order', 'POST', {
      department: 'research', people: afterOrder.slice(1).map(item => ({ id: item.id, version: item.version })),
    });
    assert.equal(response.status, 409, 'ordering must include all members of the department');
    response = await request('/api/admin/people/order', 'POST', {
      department: 'research', people: [afterOrder[0], afterOrder[0]],
    });
    assert.equal(response.status, 400, 'duplicate members are rejected');

    response = await request('/api/auth/password', 'POST', { currentPassword: loginBody.password, newPassword: 'local-new-password-2026' });
    assert.equal(response.status, 200);
    response = await request('/api/admin/people');
    assert.equal(response.status, 401, 'all prior sessions are revoked after changing password');
    response = await request('/api/auth/login', 'POST', loginBody);
    assert.equal(response.status, 401);
    response = await request('/api/auth/login', 'POST', { ...loginBody, password: 'local-new-password-2026' });
    assert.equal(response.status, 200);
    cookie = response.headers.get('Set-Cookie').split(';')[0];
    assert.equal((await request('/api/admin/people')).status, 200);
    await request('/api/auth/logout', 'POST', {});
    assert.equal((await request('/api/admin/people')).status, 401);
    for (let i = 0; i < 11; i++) response = await request('/api/auth/login', 'POST', { username: 'wrong', password: 'wrong' });
    assert.equal(response.status, 429, 'login attempts are limited');
    const stored = await db.prepare('SELECT password_hash FROM admins').first();
    assert.match(stored.password_hash, /^\$2[ab]\$12\$/);
    assert.notEqual(stored.password_hash, 'local-new-password-2026');
  } finally {
    await mf.dispose();
  }
});
