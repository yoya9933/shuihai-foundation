import { scholarships } from './scholarship-seed.js';
import { HttpError, readJson, readBytes, currentAdmin } from './auth.js';

const uuidPattern = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
const originalFiles = new Set(scholarships.map(item => `/assets/documents/${encodeURIComponent(item.file)}`));
export const taiwanDate = () => new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 10);

// Existing installations already have the original six records. Apply the verified
// 2026 announcement only to their untouched first revision, never to an edit.
const originalSlugs = {
  'scholarship-a': 'scholarship-dayu',
  'scholarship-b': 'scholarship-liu-zhenhong',
  'scholarship-c': 'scholarship-cai-boqi',
  'scholarship-d': 'scholarship-guo-xiuji',
  'scholarship-e': 'scholarship-chen-lianqi',
  'scholarship-f': 'scholarship-huimin',
};

function scholarshipSlug(id, title) {
  const name = Array.from(title.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-')).slice(0, 38).join('');
  return originalSlugs[id] || `scholarship-${name}-${id.slice(0, 8)}`;
}

function publishedFields({ data, ...row }) {
  const item = { ...JSON.parse(data), ...row };
  if (item.kind !== 'scholarship') return item;
  item.slug ||= scholarshipSlug(item.id, item.title);
  const original = scholarships.find(seed => seed.id === item.id);
  if (original && item.version === 1 && !item.applicationStart && !item.applicationEnd) {
    item.applicationStart = '2026-10-05';
    item.applicationEnd = '2026-10-16';
    item.applicationUrl = 'https://web.hyd.ncku.edu.tw/?page_id=15009';
    item.applicationInstructions = '請將填妥的申請表與應繳文件以紙本投入成大水利系辦公室的「基金會獎學金信箱」。系辦位於成功校區，近小東路側門。逾期不受理。\n獎學金洽詢處位於水利系館 3 樓 4647 室。';
    for (const award of item.awards) {
      award.group = award.group.startsWith('大學部')
        ? '成功大學水利及海洋工程學系' + award.group : '成功大學' + award.group;
    }
  }
  // Existing installations have no card note. Preserve the previous custom summary
  // until an editor explicitly changes or clears the card note.
  item.overviewNote ??= item.summary === original?.summary ? original?.overviewNote || '' : item.summary;
  return item;
}

export async function seedContent(db) {
  if (await db.prepare("SELECT key FROM site_state WHERE key = 'content_seeded'").first()) return;
  const statements = scholarships.map((item, index) => {
    const { id, file, amount, ...data } = item;
    data.applicationStart = '';
    data.applicationEnd = '';
    data.applicationUrl = '';
    data.applicationInstructions = '辦法所列申請期間為 10 月 5 日至 10 月 16 日。請至成大水利系網站「公告訊息／獎學金資訊／水利基金會獎學金／申請表格下載」取得申請表，將文件送交水利系辦公室。逾期不予受理。';
    data.attachments = [{ name: file, url: `/assets/documents/${encodeURIComponent(file)}` }];
    return db.prepare(`INSERT OR IGNORE INTO content_entries (id, kind, data, status, sort_order, updated_at)
      SELECT ?, 'scholarship', ?, 'published', ?, ? WHERE NOT EXISTS
      (SELECT 1 FROM site_state WHERE key = 'content_seeded')`)
      .bind(id, JSON.stringify(data), (index + 1) * 10, new Date().toISOString());
  });
  statements.push(db.prepare("INSERT OR IGNORE INTO site_state (key, value) VALUES ('content_seeded', '1')"));
  await db.batch(statements);
}

export async function readContent(db, admin = false) {
  await seedContent(db);
  const query = admin ? '' : "WHERE status = 'published' AND (publication_date = '' OR publication_date <= ?)";
  let statement = db.prepare(`SELECT * FROM content_entries ${query} ORDER BY sort_order, publication_date DESC, id`);
  if (!admin) statement = statement.bind(taiwanDate());
  const { results } = await statement.all();
  return results.map(publishedFields);
}

function text(value, label, maximum = 1000, required = false) {
  if (typeof value !== 'string' || value.length > maximum || (required && !value.trim())) {
    throw new HttpError(400, `請檢查${label}，最多 ${maximum} 字。`);
  }
  return value.trim();
}

function date(value, label, required = false) {
  const result = text(value, label, 10, required);
  if (result && (!/^\d{4}-\d{2}-\d{2}$/.test(result) || !Number.isFinite(Date.parse(result))
      || new Date(result).toISOString().slice(0, 10) !== result)) {
    throw new HttpError(400, `${label}日期不正確。`);
  }
  return result;
}

function lines(value, label) {
  if (!Array.isArray(value) || value.length > 40) throw new HttpError(400, `${label}最多 40 項。`);
  return value.map(item => text(item, label, 1000, true));
}

async function validateContent(db, body, id) {
  const { kind, status, sort_order } = body;
  if (!['scholarship', 'announcement'].includes(kind) || !['draft', 'published', 'archived'].includes(status)) {
    throw new HttpError(400, '內容類型或發布狀態不正確。');
  }
  if (!Number.isSafeInteger(sort_order) || sort_order < 0 || sort_order > 9999) throw new HttpError(400, '顯示順序須為 0 至 9999。');
  const data = { title: text(body.title, '標題', 160, true) };
  if (!Array.isArray(body.attachments) || body.attachments.length > 10) throw new HttpError(400, '每筆內容最多 10 份附件。');
  data.attachments = [];
  for (const file of body.attachments) {
    const name = text(file?.name, '附件名稱', 180, true);
    const url = text(file?.url, '附件網址', 1000, true);
    const id = url.match(/^\/files\/([a-f0-9-]+)$/i)?.[1];
    if (!originalFiles.has(url) && !(id && uuidPattern.test(id) && await db.prepare('SELECT id FROM content_files WHERE id = ?').bind(id).first())) {
      throw new HttpError(400, '附件不存在，請重新上傳。');
    }
    data.attachments.push({ name, url });
  }
  let publication_date = '';
  if (kind === 'announcement') {
    data.category = text(body.category, '公告分類', 40, true);
    data.body = text(body.body, '公告內容', 20000, status === 'published');
    publication_date = date(body.publication_date, '發布日期', true);
  } else {
    // Retain the original public link even after renaming or reordering.
    const previous = id && await db.prepare("SELECT data FROM content_entries WHERE id = ? AND kind = 'scholarship'").bind(id).first();
    const prior = previous && JSON.parse(previous.data);
    data.slug = prior?.slug || scholarshipSlug(id || body.id, prior?.title || data.title);
    for (const field of ['subtitle', 'summary', 'revisionLabel', 'review', 'ceremony', 'applicationInstructions']) {
      data[field] = text(body[field], '獎學金說明', 3000);
    }
    if (body.overviewNote !== undefined) data.overviewNote = text(body.overviewNote, '首頁備註', 3000);
    else if (prior?.overviewNote !== undefined) data.overviewNote = prior.overviewNote;
    data.revision = date(body.revision, '辦法版本');
    data.applicationStart = date(body.applicationStart, '申請開始');
    data.applicationEnd = date(body.applicationEnd, '申請截止');
    if (Boolean(data.applicationStart) !== Boolean(data.applicationEnd) || data.applicationStart > data.applicationEnd) {
      throw new HttpError(400, '請同時填寫申請開始與截止日期，截止日期須在開始日期之後。');
    }
    data.applicationUrl = text(body.applicationUrl, '申請表連結', 1000);
    if (data.applicationUrl) {
      let url;
      try { url = new URL(data.applicationUrl); } catch { throw new HttpError(400, '申請表連結須為完整的 HTTPS 網址。'); }
      if (url.protocol !== 'https:' || url.username || url.password) throw new HttpError(400, '申請表連結須為 HTTPS 網址。');
    }
    if (!Array.isArray(body.levels) || body.levels.length > 3 || body.levels.some(level => !['bachelor', 'master', 'doctor'].includes(level))
        || (status === 'published' && !body.levels.length)) throw new HttpError(400, '請選擇申請對象。');
    data.levels = [...new Set(body.levels)];
    for (const field of ['eligibility', 'documents', 'notes']) data[field] = lines(body[field], '條列說明');
    if (!Array.isArray(body.awards) || body.awards.length > 10 || (status === 'published' && !body.awards.length)) throw new HttpError(400, '請填寫金額與名額，最多 10 組。');
    data.awards = body.awards.map(award => ({
      group: text(award.group, '獎勵對象', 160, status === 'published'),
      amount: text(award.amount, '金額', 120, status === 'published'),
      places: text(award.places, '名額', 80, status === 'published'),
    }));
  }
  return { kind, status, sort_order, publication_date, data: JSON.stringify(data) };
}

export async function saveContent(request, db, id) {
  const body = await readJson(request, 128 * 1024);
  if (!id && (typeof body.id !== 'string' || !uuidPattern.test(body.id))) throw new HttpError(400, '新增識別碼不正確。');
  const value = await validateContent(db, body, id);
  const now = new Date().toISOString();
  if (id) {
    if (!Number.isSafeInteger(body.version) || body.version < 1) throw new HttpError(400, '資料版本不正確。');
    const result = await db.prepare(`UPDATE content_entries SET data = ?, status = ?, sort_order = ?, publication_date = ?,
      updated_at = ?, version = version + 1 WHERE id = ? AND kind = ? AND version = ?`)
      .bind(value.data, value.status, value.sort_order, value.publication_date, now, id, value.kind, body.version).run();
    if (!result.meta.changes) throw new HttpError(409, '此內容已由其他視窗更新。請保留目前文字，關閉編輯並重新整理後再編輯。');
    return { id, version: body.version + 1 };
  }
  const inserted = await db.prepare(`INSERT OR IGNORE INTO content_entries
    (id, kind, data, status, sort_order, publication_date, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)`)
    .bind(body.id, value.kind, value.data, value.status, value.sort_order, value.publication_date, now).run();
  const existing = await db.prepare('SELECT * FROM content_entries WHERE id = ?').bind(body.id).first();
  if (!inserted.meta.changes && Object.keys(value).some(key => existing[key] !== value[key])) {
    throw new HttpError(409, '這筆內容已新增，請重新整理後編輯。');
  }
  return { id: body.id, version: existing.version };
}

export async function uploadFile(request, env) {
  let name;
  try { name = decodeURIComponent(request.headers.get('X-File-Name') || ''); } catch { throw new HttpError(400, '檔名不正確。'); }
  if (!name || name.length > 180 || /[\x00-\x1f/\\]/.test(name)) throw new HttpError(400, '檔名不正確或過長。');
  const extension = name.split('.').pop().toLowerCase();
  const types = { pdf: 'application/pdf', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', doc: 'application/msword' };
  if (!Object.hasOwn(types, extension)) throw new HttpError(400, '請選擇 PDF、DOCX 或 DOC 檔案。');
  const bytes = await readBytes(request, 10 * 1024 * 1024);
  const signatures = { pdf: [37, 80, 68, 70, 45], docx: [80, 75, 3, 4], doc: [208, 207, 17, 224, 161, 177, 26, 225] };
  if (!signatures[extension].every((value, index) => bytes[index] === value)) throw new HttpError(400, '檔案內容與副檔名不符。');
  const id = crypto.randomUUID();
  await env.BUCKET.put(id, bytes);
  try {
    await env.DB.prepare('INSERT INTO content_files (id, name, type, size, created_at) VALUES (?, ?, ?, ?, ?)')
      .bind(id, name, types[extension], bytes.length, new Date().toISOString()).run();
  } catch (error) {
    await env.BUCKET.delete(id);
    throw error;
  }
  return { name, url: `/files/${id}`, size: bytes.length };
}

export async function serveFile(request, env, id) {
  if (!uuidPattern.test(id)) throw new HttpError(404, '找不到檔案。');
  const record = await env.DB.prepare('SELECT * FROM content_files WHERE id = ?').bind(id).first();
  if (!record) throw new HttpError(404, '找不到檔案。');
  const published = await env.DB.prepare(`SELECT 1 FROM content_entries e, json_each(e.data, '$.attachments') f
    WHERE e.status = 'published' AND (e.publication_date = '' OR e.publication_date <= ?)
    AND json_extract(f.value, '$.url') = ? LIMIT 1`).bind(taiwanDate(), `/files/${id}`).first();
  if (!published && !await currentAdmin(request, env.DB)) throw new HttpError(404, '找不到檔案。');
  const object = await env.BUCKET.get(id);
  if (!object) throw new HttpError(404, '找不到檔案。');
  return new Response(request.method === 'HEAD' ? null : object.body, { headers: {
    'Content-Type': record.type, 'Content-Length': String(record.size), 'Cache-Control': 'no-store',
    'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(record.name).replace(/'/g, '%27')}`,
  } });
}
