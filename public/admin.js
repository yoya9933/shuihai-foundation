'use strict';

const byId = id => document.getElementById(id);
const departments = { leadership: '董事會與執行長', promotion: '宣導組', administration: '行政組', research: '研發組', lecturers: '宣導講師' };
const roleSuggestions = {
  leadership: ['董事長', '副董事長', '執行長', '董事', '監察人'],
  promotion: ['組員', '組長'],
  administration: ['組員', '組長'],
  research: ['研究員', '副研究員', '助理研究員', '研究助理員', '專任助理'],
  lecturers: ['北區', '中區', '南區', '東區'],
};
let people = [];
let contactVersion = 1;
let department = 'all';
let editingPerson = null;
let setupRequired = false;
let savingPerson = false;
let newPersonId = null;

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
  byId('auth-description').textContent = firstSetup ? '完成首次設定後，即可使用自己的帳號密碼管理網站。' : '登入後即可管理官網人員名單。';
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
}

async function loadPeople() {
  const data = await api('/api/admin/people');
  people = data.people;
  contactVersion = data.contact.version;
  byId('contact-name').value = data.contact.name;
  renderPeople();
}

function renderPeople() {
  const search = byId('person-search').value.trim().toLocaleLowerCase();
  const status = byId('status-filter').value;
  const visible = people.filter(person => {
    const matchesDepartment = department === 'all' || person.department === department;
    const matchesStatus = status === 'all' || Boolean(person.active) === (status === 'active');
    const matchesSearch = `${person.name} ${person.role} ${departments[person.department]}`.toLocaleLowerCase().includes(search);
    return matchesDepartment && matchesStatus && matchesSearch;
  });
  const departmentOrder = Object.keys(departments);
  visible.sort((a, b) => departmentOrder.indexOf(a.department) - departmentOrder.indexOf(b.department) || a.sort_order - b.sort_order || a.name.localeCompare(b.name, 'zh-Hant'));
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
    const edit = document.createElement('button');
    edit.className = 'edit-person';
    edit.type = 'button';
    edit.textContent = '編輯';
    edit.setAttribute('aria-label', `編輯${person.name}（${person.role}）`);
    edit.addEventListener('click', () => openPerson(person));
    actionCell.append(edit);
    row.append(statusCell, actionCell);
    rows.append(row);
  }
  byId('empty-list').hidden = visible.length > 0;
  byId('list-title').textContent = department === 'all' ? '全部人員' : departments[department];
  byId('list-count').textContent = `共 ${visible.length} 筆`;
  for (const count of document.querySelectorAll('[data-count]')) {
    count.textContent = people.filter(person => count.dataset.count === 'all' || person.department === count.dataset.count).length;
  }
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
  const buttons = [...byId('person-form').querySelectorAll('button')];
  buttons.forEach(button => { button.disabled = true; });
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
    buttons.forEach(button => { button.disabled = false; });
  }
});
byId('person-dialog').addEventListener('cancel', event => { if (savingPerson) event.preventDefault(); });

byId('contact-form').addEventListener('submit', async event => {
  event.preventDefault();
  const button = event.submitter;
  button.disabled = true;
  message('contact-message', '');
  try {
    await api('/api/admin/contact', 'PUT', { name: byId('contact-name').value, version: contactVersion });
    contactVersion++;
    message('contact-message', '已儲存，官網聯絡人已更新。');
  } catch (error) {
    message('contact-message', error.message, true);
  } finally {
    button.disabled = false;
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
  button.addEventListener('click', () => byId(button.dataset.close).close());
}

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
