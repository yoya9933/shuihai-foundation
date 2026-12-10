import { hash, compare } from 'bcryptjs';

const SESSION_SECONDS = 8 * 60 * 60;
const encoder = new TextEncoder();

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export async function digest(value) {
  const bytes = await crypto.subtle.digest('SHA-256', encoder.encode(value));
  return Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, '0')).join('');
}

function randomToken() {
  return Array.from(crypto.getRandomValues(new Uint8Array(32)), byte => byte.toString(16).padStart(2, '0')).join('');
}

function cookieName(request) {
  return new URL(request.url).protocol === 'https:' ? '__Host-shuihai_session' : 'shuihai_session';
}

function sessionCookie(request, token, maxAge = SESSION_SECONDS) {
  const secure = new URL(request.url).protocol === 'https:' ? '; Secure' : '';
  return `${cookieName(request)}=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${maxAge}${secure}`;
}

function readToken(request) {
  const prefix = `${cookieName(request)}=`;
  return (request.headers.get('Cookie') || '').split(';').map(item => item.trim())
    .find(item => item.startsWith(prefix))?.slice(prefix.length) || '';
}

export async function currentAdmin(request, db) {
  const token = readToken(request);
  if (!/^[a-f0-9]{64}$/.test(token)) return null;
  return db.prepare(`
    SELECT admins.id, admins.username, admins.auth_version
    FROM sessions JOIN admins ON admins.id = sessions.admin_id
    WHERE sessions.token_hash = ? AND sessions.expires_at > ?
      AND sessions.auth_version = admins.auth_version
  `).bind(await digest(token), Math.floor(Date.now() / 1000)).first();
}

export async function requireAdmin(request, db) {
  const admin = await currentAdmin(request, db);
  if (!admin) throw new HttpError(401, '登入已逾時，請重新登入。');
  return admin;
}

export function requireSameOrigin(request, jsonBody = true) {
  if (request.headers.get('Origin') !== new URL(request.url).origin
      || request.headers.get('X-Requested-With') !== 'ShuihaiAdmin') {
    throw new HttpError(403, '請由網站後台操作。');
  }
  if (jsonBody && !request.headers.get('Content-Type')?.startsWith('application/json')) {
    throw new HttpError(415, '請使用 JSON 格式。');
  }
}

export async function readBytes(request, maximum = 8192) {
  if (!request.body) throw new HttpError(400, '請填寫資料。');
  const reader = request.body.getReader();
  const chunks = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maximum) {
      await reader.cancel();
      throw new HttpError(413, '送出的資料過長。');
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return bytes;
}

export async function readJson(request, maximum = 8192) {
  const bytes = await readBytes(request, maximum);
  try {
    const body = JSON.parse(new TextDecoder().decode(bytes));
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw new Error();
    return body;
  } catch {
    throw new HttpError(400, '資料格式不正確。');
  }
}

export async function rateLimit(request, db, action, maximum = 10) {
  const now = Math.floor(Date.now() / 1000);
  const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
  const key = await digest(`${action}:${ip}`);
  const row = await db.prepare(`
    INSERT INTO auth_limits (key, attempts, expires_at) VALUES (?, 1, ?)
    ON CONFLICT(key) DO UPDATE SET
      attempts = CASE WHEN auth_limits.expires_at <= ? THEN 1 ELSE auth_limits.attempts + 1 END,
      expires_at = CASE WHEN auth_limits.expires_at <= ? THEN excluded.expires_at ELSE auth_limits.expires_at END
    RETURNING attempts
  `).bind(key, now + 900, now, now).first();
  if (row.attempts > maximum) throw new HttpError(429, '嘗試次數過多，請於 15 分鐘後再試。');
}

export function validatePassword(password) {
  if (typeof password !== 'string' || password.length < 12 || encoder.encode(password).length > 72) {
    throw new HttpError(400, '密碼至少 12 個字元，最長 72 個英數字元；中文會占用較多長度。');
  }
}

async function createSession(request, db, admin) {
  const token = randomToken();
  const now = Math.floor(Date.now() / 1000);
  await db.batch([
    db.prepare('DELETE FROM sessions WHERE expires_at <= ?').bind(now),
    db.prepare('DELETE FROM auth_limits WHERE expires_at <= ?').bind(now),
    db.prepare('INSERT INTO sessions (token_hash, admin_id, auth_version, expires_at) VALUES (?, ?, ?, ?)')
      .bind(await digest(token), admin.id, admin.auth_version, now + SESSION_SECONDS),
  ]);
  return sessionCookie(request, token);
}

export async function setup(request, env, body) {
  await rateLimit(request, env.DB, 'setup', 5);
  if (await env.DB.prepare('SELECT id FROM admins WHERE id = 1').first()) {
    throw new HttpError(409, '管理帳號已建立，請直接登入。');
  }
  if (!env.ADMIN_SETUP_TOKEN) throw new HttpError(503, '首次設定尚未啟用，請聯絡網站維護者。');
  const given = await digest(typeof body.setupCode === 'string' ? body.setupCode.trim() : '');
  const expected = await digest(env.ADMIN_SETUP_TOKEN);
  let mismatch = 0;
  for (let i = 0; i < expected.length; i++) mismatch |= given.charCodeAt(i) ^ expected.charCodeAt(i);
  if (mismatch) throw new HttpError(403, '啟用碼不正確。');
  const username = typeof body.username === 'string' ? body.username.trim().toLowerCase() : '';
  if (!/^[a-z0-9_.@-]{3,64}$/.test(username)) {
    throw new HttpError(400, '帳號請使用 3 至 64 個英文字母、數字或 _ . @ -。');
  }
  validatePassword(body.password);
  const passwordHash = await hash(body.password, 12);
  const inserted = await env.DB.prepare('INSERT OR IGNORE INTO admins (id, username, password_hash) VALUES (1, ?, ?)')
    .bind(username, passwordHash).run();
  if (!inserted.meta.changes) throw new HttpError(409, '管理帳號已建立，請直接登入。');
  return createSession(request, env.DB, { id: 1, auth_version: 1 });
}

export async function login(request, db, body) {
  await rateLimit(request, db, 'login');
  const username = typeof body.username === 'string' ? body.username.trim().toLowerCase() : '';
  const password = typeof body.password === 'string' ? body.password : '';
  const admin = await db.prepare('SELECT * FROM admins WHERE id = 1').first();
  // Use an equal-cost hash when the account has not been initialized.
  const dummyHash = '$2b$12$000000000000000000000O6fD75.hI01gdzWQrNEVgN.Ry5FYzpeK';
  const valid = await compare(password.slice(0, 256), admin?.password_hash || dummyHash);
  if (!admin || username !== admin.username || !valid || encoder.encode(password).length > 72) {
    throw new HttpError(401, '帳號或密碼不正確。');
  }
  return createSession(request, db, admin);
}

export async function logout(request, db) {
  await db.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(await digest(readToken(request))).run();
  return sessionCookie(request, '', 0);
}

export async function changePassword(request, db, admin, body) {
  await rateLimit(request, db, 'password', 5);
  validatePassword(body.newPassword);
  const stored = await db.prepare('SELECT password_hash FROM admins WHERE id = ?').bind(admin.id).first();
  if (typeof body.currentPassword !== 'string' || encoder.encode(body.currentPassword).length > 72
      || !await compare(body.currentPassword, stored.password_hash)) {
    throw new HttpError(400, '目前密碼不正確。');
  }
  const passwordHash = await hash(body.newPassword, 12);
  const result = await db.prepare('UPDATE admins SET password_hash = ?, auth_version = auth_version + 1 WHERE id = ? AND auth_version = ?')
    .bind(passwordHash, admin.id, admin.auth_version).run();
  if (!result.meta.changes) throw new HttpError(409, '密碼已由另一個視窗變更，請重新登入。');
  return sessionCookie(request, '', 0);
}
