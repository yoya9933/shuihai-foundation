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
  ['promotion-1', '陳憲宗', 'promotion', '組長', 10],
  ['promotion-2', '陳佳琳', 'promotion', '組長', 20],
  ['administration-1', '盧貞君', 'administration', '組長', 10],
  ['research-senior-1', '周乃昉', 'research', '資深研究員', 1],
  ['research-senior-2', '呂珍謀', 'research', '資深研究員', 2],
  ['research-1', '郭晉安博士', 'research', '研究員', 10],
  ['research-2', '吳嘉文', 'research', '研究員', 20],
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
  if (seeded?.value === '1') {
    // Apply the roster revision once, even if several pages load concurrently.
    const pending = "EXISTS (SELECT 1 FROM site_state WHERE key = 'personnel_seeded' AND value = '1')";
    const now = new Date().toISOString();
    const changes = [];
    for (const [id, name, department, role, order] of initialPersonnel) {
      if (role === '資深研究員') {
        changes.push(db.prepare(`
          INSERT OR IGNORE INTO personnel (id, name, department, role, sort_order, updated_at)
          SELECT ?, ?, ?, ?, ?, ? WHERE ${pending}
          AND NOT EXISTS (SELECT 1 FROM personnel WHERE department = ? AND name = ? AND role = ?)
        `).bind(id, name, department, role, order, now, department, name, role));
      }
      const previousRole = { 'research-2': '副研究員', 'promotion-1': '組員', 'promotion-2': '組員' }[id];
      if (previousRole) {
        changes.push(db.prepare(`
          UPDATE personnel SET role = ?, updated_at = ?, version = version + 1
          WHERE id = ? AND name = ? AND department = ? AND role = ? AND ${pending}
        `).bind(role, now, id, name, department, previousRole));
      }
    }
    changes.push(db.prepare("UPDATE site_state SET value = '2' WHERE key = 'personnel_seeded' AND value = '1'"));
    await db.batch(changes);
  }
  if (seeded?.value === '1' || seeded?.value === '2') {
    // Promote only the original administrative appointment, once per database.
    await db.batch([
      db.prepare(`
        UPDATE personnel SET role = '組長', updated_at = ?, version = version + 1
        WHERE id = 'administration-1' AND department = 'administration'
          AND name = '盧貞君' AND role = '組員'
          AND EXISTS (SELECT 1 FROM site_state WHERE key = 'personnel_seeded' AND value = '2')
      `).bind(new Date().toISOString()),
      db.prepare("UPDATE site_state SET value = '3' WHERE key = 'personnel_seeded' AND value = '2'"),
    ]);
  }
  if (seeded) return;
  const statements = initialPersonnel.map(person => db.prepare(`
    INSERT INTO personnel (id, name, department, role, sort_order, updated_at)
    SELECT ?, ?, ?, ?, ?, ?
    WHERE NOT EXISTS (SELECT 1 FROM site_state WHERE key = 'personnel_seeded')
    ON CONFLICT(id) DO NOTHING
  `).bind(...person, new Date().toISOString()));
  statements.push(db.prepare("INSERT OR IGNORE INTO site_state (key, value) VALUES ('contact_name', '盧貞君')"));
  statements.push(db.prepare("INSERT OR IGNORE INTO site_state (key, value) VALUES ('personnel_seeded', '3')"));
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
    // The supplied roster includes a degree in one name. Keep the source record
    // intact and display only the name alongside the job title in the directory.
    names.push(person.id === 'research-1' && person.name === '郭晉安博士' ? '郭晉安' : person.name);
    groups.set(person.role, names);
  }
  return groups;
}

function personnelList(people, label = role => role) {
  if (!people.length) return '<p class="panel-body">目前尚無人員資料。</p>';
  return `<dl class="personnel-list">${[...grouped(people)].map(([role, names]) =>
    `<div><dt>${escapeHtml(label(role))}</dt><dd>${escapeHtml(names.join('、'))}</dd></div>`).join('')}</dl>`;
}

function staffSection(id, title, content) {
  return `<section class="panel" id="${id}" aria-labelledby="${id}-heading">
    <h2 class="panel-heading" id="${id}-heading">${title}</h2>${content}</section>`;
}

function directory(people) {
  const group = department => people.filter(person => person.department === department && person.active);
  const leadership = group('leadership');
  const lecturers = group('lecturers').map(person => {
    // Only annotate the two confirmed appointments while both are still public.
    const alsoViceChair = person.id === 'lecturer-north' && person.role === '北區' &&
      leadership.some(other => other.id === 'vice-chair' && other.role === '副董事長' && other.name === person.name);
    return alsoViceChair ? { ...person, name: person.name + '（兼）' } : person;
  });
  const research = staffSection('research', '研發組', personnelList(group('research')));
  const promotion = staffSection('promotion', '宣導組',
    personnelList(group('promotion')) + personnelList(lecturers, role => /講師$/.test(role) ? role : role + '講師'));
  const sections = `<div class="directory-grid"><div>${staffSection('leadership', '首長', personnelList(leadership))}
        ${staffSection('administration', '行政組', personnelList(group('administration')))}</div>${research}${promotion}</div>`;
  const updated = people.reduce((date, person) => Math.max(date, Date.parse(person.updated_at) || 0), 0);
  if (!updated) return sections;
  const day = new Date(updated + 8 * 3600000).toISOString().slice(0, 10);
  return sections + `<p class="directory-date">人員名單最後更新　<time datetime="${day}">${day.replaceAll('-', '/')}</time></p>`;
}

export function renderPersonnel(html, data) {
  return html.replace(/<!-- personnel:(\w+) -->[\s\S]*?<!-- \/personnel -->/g,
    (_, key) => key === 'contact' ? escapeHtml(data.contact.name) : directory(data.people));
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
