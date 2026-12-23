import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { Miniflare, convertV4MiniflareOptions } from 'miniflare';
import { scholarshipDetails, announcementDetails, applicationStatus } from '../public/content-view.js';

test('scholarship status includes both dates and never guesses an unpublished period', () => {
  const item = { applicationStart: '2026-10-05', applicationEnd: '2026-10-16' };
  assert.equal(applicationStatus({}, '2026-10-10'), '申請日期未公告');
  assert.equal(applicationStatus(item, '2026-10-04'), '即將開放');
  assert.equal(applicationStatus(item, '2026-10-05'), '開放中');
  assert.equal(applicationStatus(item, '2026-10-16'), '開放中');
  assert.equal(applicationStatus(item, '2026-10-17'), '已截止');
});

test('content previews support partial drafts and escape editable text and links', () => {
  const draft = { title: '<script>preview</script>', subtitle: '', summary: '', revisionLabel: '',
    eligibility: [], awards: [], notes: [], documents: [], attachments: [], applicationStart: '',
    applicationEnd: '', applicationInstructions: '', applicationUrl: '', review: '', ceremony: '' };
  const html = scholarshipDetails(draft, 'preview-title');
  assert.ok(html.includes('id="preview-title"'));
  assert.ok(html.includes('&lt;script&gt;preview&lt;/script&gt;'));
  assert.ok(!html.includes('<h3>'));
  assert.ok(!html.includes('<ul></ul>'));
  assert.ok(!html.includes(' · 水海基金會'));
  for (const url of ['javascript:alert(1)', 'data:text/html,unsafe', 'https://user:password@example.com', 'incomplete']) {
    assert.ok(!scholarshipDetails({ ...draft, applicationUrl: url }).includes('取得申請表'));
  }
  assert.ok(scholarshipDetails({ ...draft, applicationUrl: 'https://example.com/form?a=1&b=2' }).includes('https://example.com/form?a=1&amp;b=2'));
  const announcement = announcementDetails({ title: '預覽 <b>標題</b>', category: '獎學金', publication_date: '2099-01-01', body: '第一段\n第二行\n\n另一段 <img src=x onerror=alert(1)>', attachments: [] }, 'preview-title');
  assert.ok(announcement.includes('id="preview-title"'));
  assert.ok(announcement.includes('第一段<br>第二行</p><p>另一段 &lt;img'));
  assert.ok(!announcement.includes('<img'));
});

test('content management persists scholarships, announcements and original attachments', async () => {
  const mf = new Miniflare(convertV4MiniflareOptions({
    modules: true, scriptPath: 'dist/server/index.js', compatibilityDate: '2026-12-01',
    d1Databases: ['DB'], r2Buckets: ['BUCKET'], bindings: { ADMIN_SETUP_TOKEN: 'local-test-code' },
    assets: { directory: 'dist/client', binding: 'ASSETS', run_worker_first: true, routerConfig: { has_user_worker: true } },
  }));
  try {
    const db = await mf.getD1Database('DB');
    for (const file of (await readdir('drizzle')).filter(name => name.endsWith('.sql')).sort()) {
      for (const statement of (await readFile(`drizzle/${file}`, 'utf8')).split('--> statement-breakpoint')) {
        await db.prepare(statement.trim()).run();
      }
    }
    const origin = 'https://foundation.test';
    let cookie = '';
    const headers = () => ({ Origin: origin, Cookie: cookie, 'X-Requested-With': 'ShuihaiAdmin', 'Content-Type': 'application/json' });
    const request = (path, method = 'GET', body, extra = {}) => mf.dispatchFetch(origin + path, {
      method, headers: { ...headers(), ...extra }, body: body === undefined ? undefined : JSON.stringify(body),
    });
    const publicRequest = path => request(path, 'GET', undefined, { Cookie: '' });
    const entries = async (admin = false) => (await (await request(admin ? '/api/admin/content' : '/api/content')).json()).entries;
    assert.equal((await request('/api/admin/content')).status, 401);
    assert.equal((await request('/api/admin/content', 'POST', {})).status, 401);
    const seed = await entries();
    assert.equal(seed.length, 6);
    assert.ok(seed.every(item => item.applicationStart === '2026-10-05' && item.applicationEnd === '2026-10-16'));
    const home = await (await publicRequest('/')).text();
    assert.ok(!home.includes('目前沒有公告') && !home.includes('announcement-list'));
    assert.equal(home.match(/class="award-heading"/g).length, 6);
    assert.ok(home.includes('scholarships.html#scholarship-dayu'));
    assert.match(home, /class="hero-actions".*about\.html.*scholarships\.html/s);
    const filesPage = await (await publicRequest('/downloads.html')).text();
    assert.match(filesPage, /115學年度水利_基金會獎學金公告\.pdf/);
    assert.match(filesPage, /適用於大禹獎學金、劉震鴻先生紀念獎學金、郭秀吉技師獎學金、陳聯錃先生獎學金/);
    assert.equal(filesPage.match(/class="form-download"/g).length, 4);
    assert.equal(filesPage.match(/\.doc"/g).length, 4);
    assert.equal(filesPage.match(/\.odt"/g).length, 4);
    assert.equal(home.match(/class="status-badge/g).length, 1);
    assert.equal(home.match(/<dt>備註<\/dt>/g).length, 2);
    assert.match(home, /<h4>大學部<\/h4>.*<h4>碩士班<\/h4>/s);
    assert.match(home, /低收入家庭學生優先考量/);
    assert.match(home, /另協助安排計畫實習機會/);
    assert.match(home, /申請方式.*scholarships\.html#eligibility.*成功校區/s);
    if (applicationStatus(seed[0]) === '已截止') assert.match(home, /供下次申請參考/);
    const scholarshipPage = await (await publicRequest('/scholarships.html')).text();
    const contact = await (await publicRequest('/contact.html')).text();
    assert.match(contact, /紙本送件.*水利系辦公室.*基金會獎學金信箱/);
    assert.match(contact, /洽詢處.*4647 室/);
    assert.ok(scholarshipPage.includes('id="eligibility"'));
    assert.match(scholarshipPage, /洽詢處.*4647 室/);
    assert.match(scholarshipPage, /2026-11-07/);
    assert.equal(scholarshipPage.match(/class="requirements"/g).length, 6);
    assert.equal(scholarshipPage.match(/class="status-badge/g).length, 1);
    for (const item of seed) {
      for (const line of [...item.eligibility, ...item.documents]) assert.ok(scholarshipPage.includes(line));
      const detail = scholarshipDetails(item);
      assert.match(detail, /2026-10-16/);
      assert.match(detail, /基金會獎學金信箱/);
      assert.match(detail, /\.doc"/);
      assert.match(detail, /\.odt"/);
      assert.ok(item.awards.every(a => a.group.includes('成功大學')));
    }
    assert.equal(new Set(seed.map(item => item.id)).size, 6);
    assert.equal((await entries()).length, 6, 'seeding must be idempotent');
    let response = await request('/api/auth/setup', 'POST', { username: 'cmsadmin', password: 'cms-test-password-2026', setupCode: 'local-test-code' });
    assert.equal(response.status, 201, await response.clone().text());
    cookie = response.headers.get('Set-Cookie').split(';')[0];

    const pdf = new Uint8Array(await readFile('public/assets/documents/大禹獎學金頒發辦法.pdf'));
    const upload = (bytes, extra = {}) => mf.dispatchFetch(origin + '/api/admin/files', {
      method: 'POST', headers: { ...headers(), 'Content-Type': 'application/octet-stream', 'X-File-Name': encodeURIComponent('獎學金申請附件.pdf'), ...extra }, body: bytes,
    });
    assert.equal((await upload(pdf, { Cookie: '' })).status, 401);
    assert.equal((await upload(pdf, { Origin: 'https://attacker.test' })).status, 403);
    assert.equal((await upload(new TextEncoder().encode('<script>bad</script>'))).status, 400);
    assert.equal((await upload(new Uint8Array(10 * 1024 * 1024 + 1))).status, 413);
    response = await upload(pdf);
    assert.equal(response.status, 201, await response.clone().text());
    const file = await response.json();
    assert.equal((await publicRequest(file.url)).status, 404, 'unattached files stay private');
    assert.deepEqual(new Uint8Array(await (await request(file.url)).arrayBuffer()), pdf, 'uploaded bytes are unchanged');

    const announcement = { id: crypto.randomUUID(), kind: 'announcement', title: '獎學金申請 <script>alert(1)</script>',
      category: '獎學金', publication_date: '2026-01-01', body: '第一段公告\n補充說明\n\n第二段公告', attachments: [file], status: 'draft', sort_order: 0 };
    response = await request('/api/admin/content', 'POST', announcement);
    assert.equal(response.status, 201, await response.clone().text());
    assert.equal((await request('/api/admin/content', 'POST', announcement)).status, 201, 'create retries are idempotent');
    assert.equal((await entries(true)).length, 7);
    assert.equal((await entries()).length, 6);
    const update = { ...announcement, status: 'published', version: 1 };
    assert.equal((await request(`/api/admin/content/${announcement.id}`, 'PUT', update, { Origin: 'https://attacker.test' })).status, 403);
    assert.equal((await request(`/api/admin/content/${announcement.id}`, 'PUT', update)).status, 200);
    assert.equal((await request(`/api/admin/content/${announcement.id}`, 'PUT', update)).status, 409, 'stale writes cannot overwrite a newer edit');
    for (const path of ['/', '/announcements.html']) {
      const html = await (await publicRequest(path)).text();
      assert.ok(html.includes('獎學金申請 &lt;script&gt;alert(1)&lt;/script&gt;'));
      assert.ok(!html.includes('<script>alert(1)</script>'));
    }
    assert.deepEqual(new Uint8Array(await (await publicRequest(file.url)).arrayBuffer()), pdf);
    const detail = await (await publicRequest(`/announcements.html?id=${announcement.id}`)).text();
    assert.ok(detail.includes('第一段公告'));
    assert.ok(detail.includes('第二段公告'));
    assert.ok(detail.includes(file.url));
    assert.ok(!(await (await publicRequest('/announcements.html?q=無此關鍵字')).text()).includes('獎學金申請 &lt;script&gt;'));
    assert.match((await publicRequest(file.url)).headers.get('Content-Disposition'), /attachment/);
    assert.equal((await request(`/api/admin/content/${announcement.id}`, 'PUT', { ...update, version: 2, publication_date: '2099-01-01' })).status, 200);
    assert.equal((await entries()).length, 6, 'scheduled announcements stay hidden until publication');
    assert.equal((await publicRequest(file.url)).status, 404);
    assert.equal((await request(`/api/admin/content/${announcement.id}`, 'PUT', { ...update, version: 3, status: 'archived' })).status, 200);
    assert.equal((await entries()).length, 6);
    for (const change of [{ publication_date: '2026-02-30' }, { body: '' }, { attachments: [{ name: 'bad', url: 'javascript:alert(1)' }] }]) {
      assert.equal((await request(`/api/admin/content/${announcement.id}`, 'PUT', { ...update, ...change, version: 4 })).status, 400);
    }

    const scholarship = { ...seed[0], title: '更新後獎學金', summary: '更新後摘要', overviewNote: '更新後首頁摘要', attachments: [file],
      awards: [{ group: '大學部', amount: '每名 25,000 元', places: '8 名' }],
      applicationStart: '2026-10-01', applicationEnd: '2026-10-31', applicationInstructions: '更新後送件方式', applicationUrl: 'https://example.com/form' };
    assert.equal((await request(`/api/admin/content/${scholarship.id}`, 'PUT', scholarship)).status, 200);
    assert.equal((await request(`/api/admin/content/${scholarship.id}`, 'PUT', scholarship)).status, 409);
    const changedHome = await (await publicRequest('/')).text();
    assert.ok(changedHome.includes('更新後首頁摘要'));
    assert.equal(changedHome.match(/class="award-period"/g).length, 6);
    assert.doesNotMatch(changedHome, /獲獎名單/);
    const changedContact = await (await publicRequest('/contact.html')).text();
    assert.doesNotMatch(changedContact, /基金會獎學金信箱|4647 室/);
    assert.ok(changedContact.includes('scholarships.html#schedule'));
    const html = await (await publicRequest('/scholarships.html')).text();
    for (const text of ['更新後獎學金', '25,000', '8 名', '2026-10-31']) assert.ok(html.includes(text), text);
    const downloads = await (await publicRequest('/downloads.html')).text();
    assert.ok(downloads.includes(file.url));
    assert.ok(!downloads.includes('115學年度水利_基金會獎學金公告.pdf'));
    assert.ok(!html.includes('2026-11-07'));
    assert.ok(!downloads.includes('download>\n                <span>\n                  大禹獎學金'));
    const current = (await entries(true)).find(item => item.id === scholarship.id);
    assert.equal(current.slug, 'scholarship-dayu');
    assert.equal(current.applicationEnd, '2026-10-31');
    assert.ok(!scholarshipDetails(current).includes('?p=18563'));
    assert.ok(scholarshipDetails(current).includes('更新後送件方式'));
    assert.ok(scholarshipDetails(current).includes('https://example.com/form'));
    for (const change of [{ applicationEnd: '2026-09-01' }, { applicationEnd: '' }, { applicationUrl: 'javascript:alert(1)' }, { levels: ['invalid'] }]) {
      assert.equal((await request(`/api/admin/content/${scholarship.id}`, 'PUT', { ...current, ...change })).status, 400);
    }
    assert.equal((await request(`/api/admin/content/${scholarship.id}`, 'PUT', { ...current, status: 'archived' })).status, 200);
    for (const path of ['/', '/scholarships.html', '/downloads.html']) assert.ok(!(await (await publicRequest(path)).text()).includes('更新後獎學金'));
    assert.equal((await publicRequest(file.url)).status, 404);
    assert.equal((await entries()).length, 5);
    const newScholarship = { ...scholarship, id: crypto.randomUUID(), status: 'draft' };
    assert.equal((await request('/api/admin/content', 'POST', newScholarship)).status, 201);
    const draftLink = (await entries(true)).find(item => item.id === newScholarship.id).slug;
    assert.ok(draftLink.includes(newScholarship.title));
    assert.equal((await entries()).length, 5);
    assert.equal((await request(`/api/admin/content/${newScholarship.id}`, 'PUT', { ...newScholarship, title: '更名後的項目', version: 1, status: 'published' })).status, 200);
    assert.equal((await entries()).find(item => item.id === newScholarship.id).slug, draftLink);
    assert.equal((await entries()).length, 6);
    assert.ok((await (await publicRequest('/downloads.html')).text()).includes(file.url));
    const partialDraft = { ...newScholarship, id: crypto.randomUUID(), status: 'draft', awards: [{ group: '大學部', amount: '', places: '' }] };
    assert.equal((await request('/api/admin/content', 'POST', partialDraft)).status, 201);
    assert.equal((await request(`/api/admin/content/${partialDraft.id}`, 'PUT', { ...partialDraft, status: 'published', version: 1 })).status, 400);
    assert.ok((await (await publicRequest('/charter.html')).text()).includes('捐助章程'));
    assert.ok(!(await (await publicRequest('/charter.html')).text()).includes(' download'));
  } finally { await mf.dispose(); }
});
