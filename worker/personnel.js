export const departments = {
  leadership: '董事會與執行長',
  promotion: '宣導組',
  administration: '行政組',
  research: '研發組',
  lecturers: '宣導講師',
};

const initialPersonnel = [
  ['chair', '周乃昉', 'leadership', '董事長', 10],
  ['vice-chair', '郭秀吉', 'leadership', '副董事長', 20],
  ['executive', '呂珍謀', 'leadership', '執行長', 30],
  ['promotion-1', '陳憲宗', 'promotion', '組員', 10],
  ['promotion-2', '陳佳琳', 'promotion', '組員', 20],
  ['administration-1', '盧貞君', 'administration', '組員', 10],
  ['research-1', '郭晉安博士', 'research', '研究員', 10],
  ['research-2', '吳嘉文', 'research', '副研究員', 20],
  ['research-3', '李亮承', 'research', '副研究員', 30],
  ['research-4', '張起維', 'research', '助理研究員', 40],
  ['research-5', '呂蕙安', 'research', '助理研究員', 50],
  ['research-6', '劉愛慈', 'research', '研究助理員', 60],
  ['research-7', '林祺恩', 'research', '研究助理員', 70],
  ['research-8', '文熙葶', 'research', '專任助理', 80],
  ['research-9', '蔡秀媚', 'research', '專任助理', 90],
  ['lecturer-north', '郭秀吉', 'lecturers', '北區', 10],
  ['lecturer-central', '莊甲子', 'lecturers', '中區', 20],
  ['lecturer-south', '洪觀英', 'lecturers', '南區', 30],
];

export async function seedPersonnel(db) {
  const seeded = await db.prepare("SELECT value FROM site_state WHERE key = 'personnel_seeded'").first();
  if (seeded) return;
  const statements = initialPersonnel.map(person => db.prepare(`
    INSERT INTO personnel (id, name, department, role, sort_order, updated_at)
    SELECT ?, ?, ?, ?, ?, ?
    WHERE NOT EXISTS (SELECT 1 FROM site_state WHERE key = 'personnel_seeded')
    ON CONFLICT(id) DO NOTHING
  `).bind(...person, new Date().toISOString()));
  statements.push(db.prepare("INSERT OR IGNORE INTO site_state (key, value) VALUES ('contact_name', '盧貞君')"));
  statements.push(db.prepare("INSERT OR IGNORE INTO site_state (key, value) VALUES ('personnel_seeded', '1')"));
  // The batch is atomic, so concurrent first requests cannot partially initialize the list.
  await db.batch(statements);
}

export async function readPersonnel(db, includeInactive = false) {
  const query = includeInactive ? '' : 'WHERE active = 1';
  const rows = await db.prepare(`SELECT * FROM personnel ${query} ORDER BY sort_order, name, id`).all();
  const contact = await db.prepare("SELECT value, version FROM site_state WHERE key = 'contact_name'").first();
  return { people: rows.results, contact: { name: contact.value, version: contact.version } };
}

export function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character]);
}

function grouped(people) {
  const groups = new Map();
  for (const person of people) {
    const names = groups.get(person.role) || [];
    names.push(person.name);
    groups.set(person.role, names);
  }
  return groups;
}

function tableRows(people) {
  if (!people.length) return '<tr><td colspan="2">目前尚無人員資料。</td></tr>';
  return [...grouped(people)].map(([role, names]) => `<tr><th scope="row">${escapeHtml(role)}</th><td>${escapeHtml(names.join('、'))}</td></tr>`).join('');
}

function personnelList(people) {
  if (!people.length) return '<p>目前尚無人員資料。</p>';
  return `<dl class="personnel-list">${[...grouped(people)].map(([role, names]) => `<div><dt>${escapeHtml(role)}</dt><dd>${escapeHtml(names.join('、'))}</dd></div>`).join('')}</dl>`;
}

export function renderPersonnel(html, data) {
  const group = department => data.people.filter(person => person.department === department && person.active);
  const promotion = escapeHtml(group('promotion').map(person => person.name).join('、'));
  const administration = escapeHtml(group('administration').map(person => person.name).join('、'));
  const organization = tableRows(group('leadership'))
    + `<tr><th scope="row"><a href="lecturers.html">宣導組</a></th><td>${promotion}<h2 class="group-subheading">宣導講師</h2>${personnelList(group('lecturers'))}</td></tr>`
    + `<tr><th scope="row">行政組</th><td>${administration}</td></tr>`
    + `<tr><th scope="row"><a href="researchers.html">研發組</a></th><td>${personnelList(group('research'))}</td></tr>`;
  const replacements = {
    organization,
    research: tableRows(group('research')),
    lecturers: tableRows(group('lecturers')),
    promotion: promotion || '目前尚無人員資料。',
    contact: escapeHtml(data.contact.name),
  };
  return html.replace(/<!-- personnel:(\w+) -->[\s\S]*?<!-- \/personnel -->/g,
    (match, key) => replacements[key] ?? match);
}

export function validatePerson(input) {
  const name = typeof input.name === 'string' ? input.name.trim() : '';
  const role = typeof input.role === 'string' ? input.role.trim() : '';
  if (!name || name.length > 80) throw new Error('請填寫 1 至 80 字的姓名。');
  if (!role || role.length > 40) throw new Error('請填寫 1 至 40 字的職稱或區域。');
  if (!Object.hasOwn(departments, input.department)) throw new Error('請選擇有效的所屬單位。');
  if (!Number.isInteger(input.sort_order) || input.sort_order < 0 || input.sort_order > 9999) {
    throw new Error('排序請填寫 0 至 9999 的整數。');
  }
  if (typeof input.active !== 'boolean') throw new Error('請選擇顯示狀態。');
  return { name, role, department: input.department, sort_order: input.sort_order, active: Number(input.active) };
}
