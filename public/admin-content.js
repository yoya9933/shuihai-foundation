(() => {
  const fieldNames = ['subtitle', 'summary', 'revision', 'revisionLabel', 'review', 'ceremony', 'applicationStart', 'applicationEnd', 'applicationInstructions', 'applicationUrl'];
  const listFields = ['eligibility', 'documents', 'notes'];
  const labels = { scholarship: '獎學金', announcement: '公告' };
  const statuses = { draft: '草稿', published: '已發布', archived: '已下架' };
  let section = 'people';
  let entries = [];
  let editing = null;
  let attachments = [];
  let snapshot = '';
  let busy = false;
  let loaded = false;
  let resumeEditor = false;
  const today = () => new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 10);

  function button(label, callback, className = 'button button-secondary') {
    const node = document.createElement('button');
    node.type = 'button';
    node.className = className;
    node.textContent = label;
    node.addEventListener('click', callback);
    return node;
  }

  async function loadEntries() {
    const result = await api('/api/admin/content');
    entries = result.entries;
    loaded = true;
    renderEntries();
  }

  function renderEntries() {
    const query = byId('content-search').value.trim().toLocaleLowerCase();
    const status = byId('content-status-filter').value;
    const visible = entries.filter(item => item.kind === section && (status === 'all' || item.status === status)
      && [item.title, item.summary, item.body, item.category].join(' ').toLocaleLowerCase().includes(query));
    byId('content-count').textContent = loaded ? `共 ${visible.length} 筆` : '正在載入…';
    byId('content-list').replaceChildren();
    if (loaded && !visible.length) {
      const empty = document.createElement('p');
      empty.className = 'empty-list';
      empty.textContent = '目前沒有符合條件的內容。';
      byId('content-list').append(empty);
    }
    for (const item of visible) {
      const row = document.createElement('article');
      row.className = 'content-row';
      const heading = document.createElement('h2');
      heading.textContent = item.title;
      const badge = document.createElement('span');
      badge.className = `status-label ${item.status === 'published' ? '' : 'inactive'}`;
      badge.textContent = item.status === 'published' && item.publication_date > today() ? '排程發布' : statuses[item.status];
      const details = document.createElement('p');
      details.className = 'field-help';
      details.textContent = [item.category, item.publication_date, `順序 ${item.sort_order}`, `附件 ${item.attachments.length} 份`].filter(Boolean).join(' · ');
      const actions = document.createElement('div');
      actions.className = 'row-actions';
      actions.append(button('編輯', () => openEditor(item), 'button button-primary'));
      actions.append(button(item.status === 'published' ? '下架' : '發布', event => changeStatus(item, event.currentTarget)));
      if (item.status === 'published' && (!item.publication_date || item.publication_date <= today())) {
        const link = document.createElement('a');
        link.className = 'button button-secondary';
        link.textContent = '查看官網';
        link.href = item.kind === 'scholarship' ? `scholarships.html#notice/${item.id}` : `announcements.html?id=${item.id}`;
        link.target = '_blank';
        link.rel = 'noopener';
        actions.append(link);
      }
      row.append(heading, badge, details, actions);
      byId('content-list').append(row);
    }
  }

  async function changeStatus(item, control) {
    control.disabled = true;
    message('content-message', '');
    try {
      await api(`/api/admin/content/${item.id}`, 'PUT', { ...item, status: item.status === 'published' ? 'archived' : 'published' });
      message('content-message', item.status === 'published' ? '內容已下架。' : item.publication_date > today() ? '已設定排程發布。' : '內容已發布，官網已更新。');
      try { await loadEntries(); } catch { message('content-message', '已儲存，請重新整理以載入最新內容。', true); }
    } catch (error) {
      message('content-message', error.message, true);
    } finally { control.disabled = false; }
  }

  function addAward(award = { group: '', amount: '', places: '' }) {
    if (byId('award-rows').children.length >= 10) return;
    const row = document.createElement('div');
    row.className = 'award-edit-row';
    for (const [key, label, maximum] of [['group', '申請對象', 160], ['amount', '金額', 120], ['places', '名額', 80]]) {
      const wrapper = document.createElement('label');
      wrapper.textContent = label;
      const input = document.createElement('input');
      input.dataset.award = key;
      input.value = award[key];
      input.maxLength = maximum;
      wrapper.append(input);
      row.append(wrapper);
    }
    row.append(button('移除這組', () => { row.remove(); updateSaveState(); }));
    byId('award-rows').append(row);
  }

  function renderAttachments() {
    byId('attachment-list').replaceChildren();
    attachments.forEach((file, index) => {
      const row = document.createElement('div');
      row.className = 'attachment-row';
      const link = document.createElement('a');
      link.href = file.url;
      link.textContent = file.name;
      link.target = '_blank';
      link.rel = 'noopener';
      row.append(link, button('移除附件', () => { attachments.splice(index, 1); renderAttachments(); updateSaveState(); }));
      byId('attachment-list').append(row);
    });
  }

  function values() {
    const data = {
      id: editing.id, kind: editing.kind, version: editing.version,
      title: byId('content-title').value, status: byId('content-status').value,
      sort_order: Number(byId('content-order').value), attachments,
    };
    if (editing.kind === 'announcement') {
      data.category = byId('content-category').value;
      data.publication_date = byId('content-date').value;
      data.body = byId('content-body').value;
    } else {
      for (const field of fieldNames) data[field] = byId(`scholarship-${field}`).value;
      for (const field of listFields) data[field] = byId(`scholarship-${field}`).value.split('\n').map(line => line.trim()).filter(Boolean);
      data.levels = [...document.querySelectorAll('[name="level"]:checked')].map(input => input.value);
      data.awards = [...byId('award-rows').children]
        .map(row => Object.fromEntries([...row.querySelectorAll('input')].map(input => [input.dataset.award, input.value])))
        .filter(award => Object.values(award).some(value => value.trim()));
    }
    return data;
  }

  function openEditor(item) {
    editing = item ? { ...item } : { id: crypto.randomUUID(), kind: section };
    byId('content-form').reset();
    byId('content-dialog-title').textContent = `${item ? '編輯' : '新增'}${labels[section]}`;
    byId('content-title').value = item?.title || '';
    byId('content-status').value = item?.status || 'draft';
    byId('content-order').value = item?.sort_order ?? 0;
    byId('content-category').value = item?.category || '一般公告';
    byId('content-date').value = item?.publication_date || today();
    byId('content-body').value = item?.body || '';
    for (const field of fieldNames) byId(`scholarship-${field}`).value = item?.[field] || '';
    for (const field of listFields) byId(`scholarship-${field}`).value = (item?.[field] || []).join('\n');
    for (const input of document.querySelectorAll('[name="level"]')) input.checked = item?.levels?.includes(input.value) || false;
    byId('award-rows').replaceChildren();
    if (section === 'scholarship') (item?.awards || [{ group: '', amount: '', places: '' }]).forEach(addAward);
    for (const kind of ['announcement', 'scholarship']) {
      byId(`${kind}-fields`).hidden = section !== kind;
      for (const control of byId(`${kind}-fields`).querySelectorAll('input, textarea, button')) control.disabled = section !== kind;
    }
    attachments = (item?.attachments || []).map(file => ({ ...file }));
    renderAttachments();
    byId('discard-content').hidden = true;
    message('content-error', '');
    snapshot = JSON.stringify(values());
    updateSaveState();
    byId('content-dialog').showModal();
    byId('content-title').focus();
  }

  function closeEditor() {
    if (busy) return;
    if (snapshot !== JSON.stringify(values())) {
      byId('discard-content').hidden = false;
      byId('keep-content').focus();
    } else byId('content-dialog').close();
  }

  function setBusy(value) {
    busy = value;
    for (const control of byId('content-form').querySelectorAll('button, input, select, textarea')) {
      control.disabled = value || Boolean(control.closest('#announcement-fields, #scholarship-fields')?.hidden);
    }
    byId('save-content').textContent = value ? '正在儲存…' : saveLabel();
    if (!value) updateSaveState();
  }

  function saveLabel() {
    if (byId('content-status').value === 'draft') return '儲存草稿';
    if (byId('content-status').value === 'archived') return '儲存並下架';
    if (editing?.kind === 'announcement' && byId('content-date').value > today()) return '儲存並排程發布';
    return '儲存並發布';
  }

  function updateSaveState() {
    if (!editing || busy) return;
    byId('save-content').textContent = saveLabel();
    byId('content-save-state').textContent = snapshot === JSON.stringify(values()) ? '' : '有未儲存的變更';
  }

  byId('content-files').addEventListener('change', async () => {
    const files = [...byId('content-files').files];
    if (!files.length) return;
    message('content-error', '');
    if (attachments.length + files.length > 10 || files.some(file => file.size > 10 * 1024 * 1024)) {
      message('content-error', '每筆最多 10 份附件，每份上限 10 MB。', true);
      byId('content-files').value = '';
      return;
    }
    setBusy(true);
    byId('save-content').textContent = '正在上傳附件…';
    try {
      for (const file of files) {
        const response = await fetch('/api/admin/files', {
          method: 'POST', credentials: 'same-origin',
          headers: { 'X-Requested-With': 'ShuihaiAdmin', 'X-File-Name': encodeURIComponent(file.name), 'Content-Type': 'application/octet-stream' }, body: file,
        });
        const result = await response.json();
        if (response.status === 401) {
          showAuth(false);
          message('auth-error', '登入已逾時，請重新登入後繼續編輯。', true);
        }
        if (!response.ok) throw new Error(result.error || '上傳失敗，請重新選擇檔案。');
        attachments.push({ name: result.name, url: result.url });
        renderAttachments();
        setBusy(true);
      }
    } catch (error) { message('content-error', error.message, true); }
    finally { byId('content-files').value = ''; setBusy(false); }
  });

  byId('content-form').addEventListener('submit', async event => {
    event.preventDefault();
    if (busy) return;
    const body = values();
    setBusy(true);
    message('content-error', '');
    try {
      const result = await api(editing.version ? `/api/admin/content/${editing.id}` : '/api/admin/content', editing.version ? 'PUT' : 'POST', body);
      editing.version = result.version;
      snapshot = JSON.stringify(values());
      byId('content-dialog').close();
      message('content-message', body.status === 'draft' ? '草稿已儲存。' : body.status === 'archived' ? '內容已儲存並下架。' : body.publication_date > today() ? '已儲存並設定排程發布。' : '已儲存，官網內容已更新。');
      try { await loadEntries(); } catch { message('content-message', '已儲存，請重新整理以載入最新內容。', true); }
    } catch (error) {
      message('content-error', error.message, true);
      byId('content-error').scrollIntoView({ block: 'nearest' });
    }
    finally { setBusy(false); }
  });

  byId('management-nav').addEventListener('click', async event => {
    const target = event.target.closest('[data-section]');
    if (!target) return;
    section = target.dataset.section;
    for (const control of byId('management-nav').querySelectorAll('button')) control.setAttribute('aria-pressed', String(control === target));
    byId('personnel-panel').hidden = section !== 'people';
    byId('personnel-sidebar').hidden = section !== 'people';
    byId('content-panel').hidden = section === 'people';
    byId('preview-link').href = section === 'people' ? 'personnel.html' : section === 'scholarship' ? 'scholarships.html' : 'announcements.html';
    if (section === 'people') return;
    byId('content-heading').textContent = `${labels[section]}管理`;
    byId('add-content').textContent = `新增${labels[section]}`;
    byId('content-search').value = '';
    byId('content-status-filter').value = 'all';
    message('content-message', '');
    renderEntries();
    try { await loadEntries(); } catch (error) { message('content-message', error.message, true); }
  });
  byId('add-content').addEventListener('click', () => openEditor());
  byId('add-award').addEventListener('click', () => { addAward(); updateSaveState(); });
  byId('content-form').addEventListener('input', updateSaveState);
  byId('content-form').addEventListener('change', updateSaveState);
  byId('content-search').addEventListener('input', renderEntries);
  byId('content-status-filter').addEventListener('change', renderEntries);
  byId('refresh-content').addEventListener('click', async event => {
    event.currentTarget.disabled = true;
    try { await loadEntries(); message('content-message', '已載入最新內容。'); }
    catch (error) { message('content-message', error.message, true); }
    finally { byId('refresh-content').disabled = false; }
  });
  byId('close-content').addEventListener('click', closeEditor);
  byId('cancel-content').addEventListener('click', closeEditor);
  byId('content-dialog').addEventListener('cancel', event => { event.preventDefault(); closeEditor(); });
  byId('keep-content').addEventListener('click', () => { byId('discard-content').hidden = true; });
  byId('confirm-discard').addEventListener('click', () => byId('content-dialog').close());
  document.addEventListener('admin-auth', () => { resumeEditor ||= byId('content-dialog').open; });
  document.addEventListener('admin-ready', () => {
    loaded = false;
    entries = [];
    if (resumeEditor) { byId('content-dialog').showModal(); resumeEditor = false; }
    if (section !== 'people') loadEntries().catch(error => message('content-message', error.message, true));
  });
  window.addEventListener('beforeunload', event => {
    if (byId('content-dialog').open && (busy || snapshot !== JSON.stringify(values()))) { event.preventDefault(); event.returnValue = ''; }
  });
})();
