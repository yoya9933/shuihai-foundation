'use strict';

const byId = id => document.getElementById(id);
const departments = { leadership: '董事會與執行長', promotion: '宣導組', administration: '行政組', research: '研發組', lecturers: '宣導講師' };
const roleSuggestions = {
  leadership: ['董事長', '副董事長', '執行長', '董事', '監察人'],
  promotion: ['組長', '組員'],
  administration: ['組長', '組員'],
  research: ['資深研究員', '研究員', '副研究員', '助理研究員', '研究助理員', '專任助理'],
  lecturers: ['北區', '中區', '南區', '東區'],
};
let people = [];
let contactVersion = 1;
let department = 'all';
let editingPerson = null;
let setupRequired = false;
let savingPerson = false;
let newPersonId = null;
let sorting = false;
let personSnapshot = '';
let contactSnapshot = '';
let resumePersonEditor = false;

function message(id, text, isError = false) {
  const element = byId(id);
  element.textContent = text;
  element.hidden = !text;
  element.classList.toggle('is-error', isError);
}

async function api(path, method = 'GET', body) {
  let response;
  try {
    response = await fetch(path, {
      method, credentials: 'same-origin', cache: 'no-store',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'ShuihaiAdmin' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new Error('無法連線，請確認網路後再試。');
  }
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (response.status === 401 && !path.endsWith('/login')) {
      showAuth(false);
      message('auth-error', '登入已逾時，請重新登入。', true);
    }
    throw new Error(result.error || '操作未完成，請稍後再試。');
  }
  return result;
}

function showAuth(firstSetup) {
  resumePersonEditor ||= byId('person-dialog').open;
  document.dispatchEvent(new Event('admin-auth'));
  setupRequired = firstSetup;
  byId('dashboard').hidden = true;
  byId('auth-panel').hidden = false;
  byId('logout').hidden = true;
  byId('account-name').hidden = true;
  byId('setup-fields').hidden = !firstSetup;
  byId('setup-password-fields').hidden = !firstSetup;
  byId('setup-code').required = firstSetup;
  byId('password-confirm').required = firstSetup;
  byId('auth-title').textContent = firstSetup ? '建立管理帳號' : '管理者登入';
  byId('auth-description').textContent = firstSetup ? '完成首次設定後，即可使用自己的帳號密碼管理網站。' : '管理人員、獎學金與最新公告。';
  byId('auth-submit').textContent = firstSetup ? '建立帳號並進入後台' : '登入後台';
  byId('password').autocomplete = firstSetup ? 'new-password' : 'current-password';
  byId('password').minLength = firstSetup ? 12 : 1;
  if (firstSetup && !byId('username').value) byId('username').value = 'admin';
  for (const dialog of document.querySelectorAll('dialog[open]')) dialog.close();
}

async function openDashboard(username) {
  await loadPeople();
  byId('auth-panel').hidden = true;
  byId('dashboard').hidden = false;
  byId('logout').hidden = false;
  byId('account-name').textContent = username;
  byId('account-name').hidden = false;
  if (resumePersonEditor) {
    message('person-error', '');
    byId('person-dialog').showModal();
    resumePersonEditor = false;
  }
  document.dispatchEvent(new Event('admin-ready'));
}

async function loadPeople(resetContact = false) {
  const data = await api('/api/admin/people');
  people = data.people;
  if (data.contact.version >= contactVersion && (resetContact || byId('contact-name').value === contactSnapshot)) {
    contactVersion = data.contact.version;
    byId('contact-name').value = data.contact.name;
    contactSnapshot = data.contact.name;
  }
  updateContactState();
  renderPeople();
}

function updateContactState() {
  byId('reload-contact').hidden = byId('contact-name').value === contactSnapshot;
}

function orderedPeople() {
  const ordered = [];
  for (const unit of Object.keys(departments)) {
    const members = people.filter(person => person.department === unit)
      .sort((a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name, 'zh-Hant'));
    const roles = new Map();
    for (const member of members) {
      const group = roles.get(member.role) || [];
      group.push(member);
      roles.set(member.role, group);
    }
    ordered.push(...[...roles.values()].flat());
  }
  return ordered;
}

function renderPeople() {
  const search = byId('person-search').value.trim().toLocaleLowerCase();
  const status = byId('status-filter').value;
  const ordered = orderedPeople();
  const visible = ordered.filter(person => {
    const matchesDepartment = department === 'all' || person.department === department;
    const matchesStatus = status === 'all' || Boolean(person.active) === (status === 'active');
    const matchesSearch = `${person.name} ${person.role} ${departments[person.department]}`.toLocaleLowerCase().includes(search);
    return matchesDepartment && matchesStatus && matchesSearch;
  });
  const rows = byId('people-rows');
  rows.replaceChildren();
  for (const person of visible) {
    const row = document.createElement('tr');
    row.classList.toggle('inactive-row', !person.active);
    for (const value of [person.name, departments[person.department], person.role, person.sort_order]) {
      const cell = document.createElement('td');
      cell.textContent = value;
      row.append(cell);
    }
    const statusCell = document.createElement('td');
    const badge = document.createElement('span');
    badge.className = person.active ? 'status-label' : 'status-label inactive';
    badge.textContent = person.active ? '顯示中' : '已停用';
    statusCell.append(badge);
    const actionCell = document.createElement('td');
    const actions = document.createElement('div');
    actions.className = 'row-actions';
    const edit = document.createElement('button');
    edit.className = 'edit-person';
    edit.type = 'button';
    edit.textContent = '編輯';
    edit.disabled = sorting;
    edit.setAttribute('aria-label', `編輯${person.name}（${person.role}）`);
    edit.addEventListener('click', () => openPerson(person));
    actions.append(edit);
    const peers = ordered.filter(item => item.department === person.department && item.role === person.role);
    const position = peers.findIndex(item => item.id === person.id);
    if (peers.length > 1) {
      for (const [label, direction] of [['上移', -1], ['下移', 1]]) {
        const move = document.createElement('button');
        move.type = 'button';
        move.className = 'move-person';
        move.textContent = label;
        move.setAttribute('aria-label', `${label}${person.name}（${person.role}）`);
        move.disabled = sorting || position + direction < 0 || position + direction >= peers.length;
        move.addEventListener('click', () => movePerson(person, peers[position + direction]));
        actions.append(move);
      }
    }
    actionCell.append(actions);
    row.append(statusCell, actionCell);
    rows.append(row);
  }
  byId('empty-list').hidden = visible.length > 0;
  byId('list-title').textContent = department === 'all' ? '全部人員' : departments[department];
  const activeCount = visible.filter(person => person.active).length;
  byId('list-count').textContent = `共 ${visible.length} 筆 · 顯示 ${activeCount} 筆 · 停用 ${visible.length - activeCount} 筆`;
  byId('add-person').disabled = sorting;
  byId('refresh-list').disabled = sorting;
  byId('preview-link').href = department === 'research' ? 'personnel.html#research'
    : ['promotion', 'lecturers'].includes(department) ? 'personnel.html#promotion' : 'personnel.html';
  for (const count of document.querySelectorAll('[data-count]')) {
    count.textContent = people.filter(person => count.dataset.count === 'all' || person.department === count.dataset.count).length;
  }
}

async function movePerson(person, neighbor) {
  if (sorting || !neighbor) return;
  const members = orderedPeople().filter(item => item.department === person.department);
  const currentIndex = members.findIndex(item => item.id === person.id);
  const neighborIndex = members.findIndex(item => item.id === neighbor.id);
  [members[currentIndex], members[neighborIndex]] = [members[neighborIndex], members[currentIndex]];
  sorting = true;
  renderPeople();
  message('page-message', '正在儲存順序…');
  try {
    await api('/api/admin/people/order', 'POST', {
      department: person.department,
      people: members.map(item => ({ id: item.id, version: item.version })),
    });
    try {
      await loadPeople();
      message('page-message', '順序已儲存，官網名單已更新。');
    } catch {
      message('page-message', '順序已儲存，請重新整理以載入最新名單。', true);
    }
  } catch (error) {
    message('page-message', error.message, true);
  } finally {
    sorting = false;
    renderPeople();
  }
}

function personFormValues() {
  return JSON.stringify(['person-name', 'person-department', 'person-role', 'person-order']
    .map(id => byId(id).value).concat(byId('person-active').checked));
}

function mayClosePerson() {
  if (savingPerson) return false;
  return personSnapshot === personFormValues() || window.confirm('人員資料尚未儲存。確定放棄這次修改？');
}

function updateRoleSuggestions() {
  const selected = byId('person-department').value;
  byId('role-label').textContent = selected === 'lecturers' ? '區域' : '職稱';
  const roles = new Set([...roleSuggestions[selected], ...people.filter(person => person.department === selected).map(person => person.role)]);
  byId('role-suggestions').replaceChildren(...[...roles].map(role => {
    const option = document.createElement('option');
    option.value = role;
    return option;
  }));
}

function openPerson(person = null) {
  editingPerson = person;
  newPersonId = person ? null : crypto.randomUUID();
  byId('person-form').reset();
  const selected = person?.department || (department === 'all' ? 'research' : department);
  byId('person-dialog-title').textContent = person ? '編輯人員' : '新增人員';
  byId('person-name').value = person?.name || '';
  byId('person-department').value = selected;
  byId('person-role').value = person?.role || '';
  const lastOrder = Math.max(0, ...people.filter(item => item.department === selected).map(item => item.sort_order));
  byId('person-order').value = person?.sort_order ?? Math.min(lastOrder + 10, 9999);
  byId('person-active').checked = person ? Boolean(person.active) : true;
  updateRoleSuggestions();
  personSnapshot = personFormValues();
  message('person-error', '');
  byId('person-dialog').showModal();
  byId('person-name').focus();
}

byId('auth-form').addEventListener('submit', async event => {
  event.preventDefault();
  message('auth-error', '');
  if (setupRequired && byId('password').value !== byId('password-confirm').value) {
    message('auth-error', '兩次輸入的密碼不一致。', true);
    return;
  }
  const button = byId('auth-submit');
  button.disabled = true;
  const username = byId('username').value.trim();
  try {
    await api(setupRequired ? '/api/auth/setup' : '/api/auth/login', 'POST', {
      username, password: byId('password').value, setupCode: byId('setup-code').value,
    });
    byId('password').value = '';
    byId('password-confirm').value = '';
    byId('setup-code').value = '';
    setupRequired = false;
    showAuth(false);
    await openDashboard(username);
  } catch (error) {
    message('auth-error', error.message, true);
  } finally {
    button.disabled = false;
  }
});

byId('logout').addEventListener('click', async () => {
  byId('logout').disabled = true;
  try {
    await api('/api/auth/logout', 'POST', {});
    people = [];
    byId('people-rows').replaceChildren();
    showAuth(false);
    message('auth-error', '');
  } catch (error) {
    message('page-message', error.message, true);
  } finally {
    byId('logout').disabled = false;
  }
});

byId('department-filters').addEventListener('click', event => {
  const button = event.target.closest('[data-department]');
  if (!button) return;
  department = button.dataset.department;
  for (const item of byId('department-filters').querySelectorAll('button')) item.setAttribute('aria-pressed', String(item === button));
  renderPeople();
});
byId('person-search').addEventListener('input', renderPeople);
byId('status-filter').addEventListener('change', renderPeople);
byId('clear-filters').addEventListener('click', () => {
  byId('person-search').value = '';
  byId('status-filter').value = 'all';
  department = 'all';
  for (const item of byId('department-filters').querySelectorAll('button')) {
    item.setAttribute('aria-pressed', String(item.dataset.department === 'all'));
  }
  renderPeople();
  byId('person-search').focus();
});
byId('person-department').addEventListener('change', updateRoleSuggestions);
byId('add-person').addEventListener('click', () => openPerson());
byId('refresh-list').addEventListener('click', async () => {
  byId('refresh-list').disabled = true;
  try {
    await loadPeople();
    message('page-message', '已載入最新名單。');
  } catch (error) {
    message('page-message', error.message, true);
  } finally {
    byId('refresh-list').disabled = false;
  }
});

byId('person-form').addEventListener('submit', async event => {
  event.preventDefault();
  if (savingPerson) return;
  savingPerson = true;
  const controls = [...byId('person-form').querySelectorAll('button, input, select')];
  controls.forEach(control => { control.disabled = true; });
  message('person-error', '');
  const body = {
    name: byId('person-name').value, department: byId('person-department').value,
    role: byId('person-role').value, sort_order: Number(byId('person-order').value), active: byId('person-active').checked,
  };
  if (editingPerson) body.version = editingPerson.version;
  else body.id = newPersonId;
  try {
    const path = editingPerson ? `/api/admin/people/${editingPerson.id}` : '/api/admin/people';
    await api(path, editingPerson ? 'PUT' : 'POST', body);
    byId('person-dialog').close();
    message('page-message', '已儲存，官網人員名單已更新。');
    try { await loadPeople(); } catch { message('page-message', '資料已儲存。名單重新載入失敗，請按重新整理。', true); }
  } catch (error) {
    message('person-error', error.message, true);
  } finally {
    savingPerson = false;
    controls.forEach(control => { control.disabled = false; });
  }
});
byId('person-dialog').addEventListener('cancel', event => { if (!mayClosePerson()) event.preventDefault(); });

byId('contact-form').addEventListener('submit', async event => {
  event.preventDefault();
  const controls = [...byId('contact-form').querySelectorAll('button, input')];
  const submittedName = byId('contact-name').value.trim();
  controls.forEach(control => { control.disabled = true; });
  message('contact-message', '');
  try {
    await api('/api/admin/contact', 'PUT', { name: submittedName, version: contactVersion });
    contactVersion++;
    if (byId('contact-name').value.trim() === submittedName) byId('contact-name').value = submittedName;
    contactSnapshot = submittedName;
    updateContactState();
    message('contact-message', '已儲存，官網聯絡人已更新。');
  } catch (error) {
    message('contact-message', error.message, true);
  } finally {
    controls.forEach(control => { control.disabled = false; });
  }
});

byId('contact-name').addEventListener('input', updateContactState);
byId('reload-contact').addEventListener('click', async () => {
  const controls = [...byId('contact-form').querySelectorAll('button, input')];
  controls.forEach(control => { control.disabled = true; });
  try {
    await loadPeople(true);
    message('contact-message', '已載入最新聯絡人。');
  } catch (error) {
    message('contact-message', error.message, true);
  } finally {
    controls.forEach(control => { control.disabled = false; });
  }
});

byId('open-password').addEventListener('click', () => {
  byId('password-form').reset();
  message('password-error', '');
  byId('password-dialog').showModal();
});
byId('password-form').addEventListener('submit', async event => {
  event.preventDefault();
  message('password-error', '');
  if (byId('new-password').value !== byId('new-password-confirm').value) {
    message('password-error', '兩次輸入的新密碼不一致。', true);
    return;
  }
  const button = event.submitter;
  button.disabled = true;
  try {
    await api('/api/auth/password', 'POST', {
      currentPassword: byId('current-password').value, newPassword: byId('new-password').value,
    });
    byId('password-form').reset();
    byId('password-dialog').close();
    showAuth(false);
    message('auth-error', '密碼已更新，請使用新密碼登入。');
  } catch (error) {
    message('password-error', error.message, true);
  } finally {
    button.disabled = false;
  }
});
for (const button of document.querySelectorAll('[data-close]')) {
  button.addEventListener('click', () => {
    if (button.dataset.close === 'person-dialog' && !mayClosePerson()) return;
    byId(button.dataset.close).close();
  });
}

window.addEventListener('beforeunload', event => {
  const unsavedPerson = (byId('person-dialog').open || resumePersonEditor) && personSnapshot !== personFormValues();
  const unsavedContact = contactSnapshot !== byId('contact-name').value;
  if (unsavedPerson || unsavedContact) {
    event.preventDefault();
    event.returnValue = '';
  }
});

async function initialize() {
  try {
    const status = await api('/api/auth/status');
    if (status.username) await openDashboard(status.username);
    else showAuth(status.setupRequired);
  } catch (error) {
    showAuth(false);
    message('auth-error', error.message, true);
  } finally {
    byId('initial-loading').hidden = true;
  }
}
initialize();
