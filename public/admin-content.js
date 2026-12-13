(() => {
  const fieldNames = ['subtitle', 'summary', 'overviewNote', 'revision', 'revisionLabel', 'review', 'ceremony', 'applicationStart', 'applicationEnd', 'applicationInstructions', 'applicationUrl'];
  const listFields = ['eligibility', 'documents', 'notes'];
  const labels = { scholarship: '獎學金', announcement: '公告' };
  const statuses = { draft: '草稿', published: '已發布', scheduled: '排程發布', archived: '已下架' };
  let section = 'people';
  let entries = [];
  let editing = null;
  let attachments = [];
  let pendingFiles = [];
  let snapshot = '';
  let busy = false;
  let loaded = false;
  let resumeEditor = false;
  const today = () => new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 10);
  const publicationStatus = item => item.status === 'published' && item.publication_date > today() ? 'scheduled' : item.status;
  const updateTime = new Intl.DateTimeFormat('zh-TW', { timeZone: 'Asia/Taipei', dateStyle: 'short', timeStyle: 'short', hour12: false });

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
    const visible = entries.filter(item => item.kind === section && (status === 'all' || publicationStatus(item) === status)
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
      const state = publicationStatus(item);
      badge.className = `status-label ${state === 'published' ? '' : state === 'scheduled' ? 'scheduled' : 'inactive'}`;
      badge.textContent = statuses[state];
      const details = document.createElement('p');
      details.className = 'field-help';
      const period = item.applicationStart ? `申請期間 ${item.applicationStart} 至 ${item.applicationEnd}` : '';
      details.textContent = [item.category, item.publication_date, period, `順序 ${item.sort_order}`, `附件 ${item.attachments.length} 份`].filter(Boolean).join(' · ');
      const actions = document.createElement('div');
      actions.className = 'row-actions';
      actions.append(button('編輯', () => openEditor(item), 'button button-primary'));
      actions.append(button(state === 'scheduled' ? '取消排程' : item.status === 'published' ? '下架' : '發布', event => changeStatus(item, event.currentTarget)));
      if (item.status === 'published' && (!item.publication_date || item.publication_date <= today())) {
        const link = document.createElement('a');
        link.className = 'button button-secondary';
        link.textContent = '查看官網';
        link.href = item.kind === 'scholarship' ? `scholarships.html#${encodeURIComponent(item.slug)}` : `announcements.html?id=${item.id}`;
        link.target = '_blank';
        link.rel = 'noopener';
        actions.append(link);
      }
      const updated = document.createElement('p');
      updated.className = 'content-updated';
      updated.textContent = `最後更新 ${updateTime.format(new Date(item.updated_at))}`;
      row.append(heading, badge, details, updated, actions);
      byId('content-list').append(row);
    }
  }

  async function changeStatus(item, control) {
    control.disabled = true;
    message('content-message', '');
    try {
      await api(`/api/admin/content/${item.id}`, 'PUT', { ...item, status: item.status === 'published' ? 'archived' : 'published' });
      message('content-message', publicationStatus(item) === 'scheduled' ? '排程已取消，內容已下架。' : item.status === 'published' ? '內容已下架。' : item.publication_date > today() ? '已設定排程發布。' : '內容已發布，官網已更新。');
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

  function renderPendingFiles() {
    byId('pending-file-list').replaceChildren();
    for (const [index, file] of pendingFiles.entries()) {
      const row = document.createElement('li');
      const name = document.createElement('span');
      name.textContent = file.name;
      row.append(name, button('移除待上傳檔案', () => {
        pendingFiles.splice(index, 1);
        renderPendingFiles();
        message('upload-message', '');
        updateSaveState();
      }));
      byId('pending-file-list').append(row);
    }
    byId('pending-files').hidden = !pendingFiles.length;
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
    for (const [index, detail] of [...byId('scholarship-fields').querySelectorAll('details')].entries()) detail.open = index === 0;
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
    pendingFiles = [];
    renderAttachments();
    renderPendingFiles();
    byId('discard-content').hidden = true;
    message('content-error', '');
    message('upload-message', '');
    snapshot = JSON.stringify(values());
    updateSaveState();
    byId('content-dialog').showModal();
    byId('content-title').focus();
  }

  function closeEditor() {
    if (busy) return;
    if (pendingFiles.length || snapshot !== JSON.stringify(values())) {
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

  function publicationDescription() {
    if (byId('content-status').value === 'draft') return '草稿保留於管理後台，可隨時繼續編輯。';
    if (byId('content-status').value === 'archived') return '儲存後，這筆內容會從官網下架。';
    if (editing?.kind === 'announcement' && byId('content-date').value > today()) return `將於 ${byId('content-date').value} 臺灣時間零時發布。`;
    return '儲存後立即更新官網。';
  }

  function updateSaveState() {
    if (!editing || busy) return;
    const publishing = byId('content-status').value === 'published';
    byId('content-category').required = editing.kind === 'announcement';
    byId('content-date').required = editing.kind === 'announcement';
    byId('content-body').required = editing.kind === 'announcement' && publishing;
    for (const input of byId('award-rows').querySelectorAll('input')) input.required = publishing;
    const level = document.querySelector('[name="level"]');
    level.setCustomValidity(editing.kind === 'scholarship' && publishing && !document.querySelector('[name="level"]:checked') ? '請選擇申請對象。' : '');
    const start = byId('scholarship-applicationStart');
    const end = byId('scholarship-applicationEnd');
    start.required = Boolean(end.value);
    end.required = Boolean(start.value);
    end.min = start.value;
    byId('save-content').textContent = saveLabel();
    byId('save-content').disabled = pendingFiles.length > 0;
    byId('content-files').disabled = pendingFiles.length > 0;
    byId('content-publication-help').textContent = publicationDescription();
    byId('content-save-state').textContent = pendingFiles.length ? `尚有 ${pendingFiles.length} 份附件待上傳`
      : snapshot === JSON.stringify(values()) ? '' : '有未儲存的變更';
  }

  byId('preview-content').addEventListener('click', async () => {
    const control = byId('preview-content');
    const entry = editing;
    control.disabled = true;
    message('content-error', '');
    try {
      const { scholarshipDetails, announcementDetails } = await import('./content-view.js?v=4d6b53af7edc');
      if (!byId('content-dialog').open || entry !== editing) return;
      const item = values();
      item.title = item.title.trim() || '尚未填寫標題';
      byId('content-preview-body').innerHTML = item.kind === 'scholarship'
        ? scholarshipDetails(item, 'preview-title') : announcementDetails(item, 'preview-title');
      for (const link of byId('content-preview-body').querySelectorAll('a')) {
        link.target = '_blank';
        link.rel = 'noopener';
      }
      byId('content-preview-status').textContent = publicationDescription();
      byId('content-preview-dialog').showModal();
      byId('content-preview-dialog').scrollTop = 0;
    } catch {
      message('content-error', '預覽載入失敗，請確認網路後再試。', true);
      byId('content-error').scrollIntoView({ block: 'nearest' });
    } finally { control.disabled = false; }
  });
  byId('close-content-preview').addEventListener('click', () => byId('content-preview-dialog').close());
  byId('content-preview-dialog').addEventListener('close', () => byId('content-preview-body').replaceChildren());
  byId('content-form').addEventListener('invalid', event => {
    const detail = event.target.closest('details');
    if (detail) detail.open = true;
  }, true);

  byId('content-files').addEventListener('change', () => {
    const files = [...byId('content-files').files];
    byId('content-files').value = '';
    if (busy || pendingFiles.length) return;
    if (!files.length) return;
    if (attachments.length + files.length > 10) {
      message('upload-message', `已選擇 ${files.length} 份檔案，目前還可新增 ${10 - attachments.length} 份附件。`, true);
      return;
    }
    const errors = [];
    for (const file of files) {
      if (!/\.(pdf|docx?)$/i.test(file.name)) errors.push(`「${file.name}」須為 PDF、DOC 或 DOCX 檔案。`);
      if (file.name.length > 180 || /[\x00-\x1f/\\]/.test(file.name)) errors.push(`「${file.name}」的檔名須在 180 字以內，並移除特殊控制字元。`);
      if (!file.size || file.size > 10 * 1024 * 1024) errors.push(`「${file.name}」須有檔案內容，且大小在 10 MB 以內。`);
    }
    if (errors.length) {
      message('upload-message', errors.join('\n'), true);
      return;
    }
    pendingFiles = files;
    renderPendingFiles();
    uploadPendingFiles();
  });

  async function uploadPendingFiles() {
    if (busy || !pendingFiles.length) return;
    const total = pendingFiles.length;
    let completed = 0;
    setBusy(true);
    byId('save-content').textContent = '正在上傳附件…';
    try {
      while (pendingFiles.length) {
        const file = pendingFiles[0];
        message('upload-message', `正在上傳第 ${completed + 1}／${total} 份「${file.name}」`);
        let response;
        try {
          response = await fetch('/api/admin/files', {
            method: 'POST', credentials: 'same-origin',
            headers: { 'X-Requested-With': 'ShuihaiAdmin', 'X-File-Name': encodeURIComponent(file.name), 'Content-Type': 'application/octet-stream' }, body: file,
          });
        } catch { throw new Error('連線中斷，請確認網路後重試。'); }
        const result = await response.json().catch(() => ({}));
        if (response.status === 401) {
          showAuth(false);
          message('auth-error', '登入已逾時，請重新登入後繼續編輯及上傳附件。', true);
        }
        if (!response.ok) throw new Error(result.error || '上傳失敗，請稍後重試。');
        if (typeof result.name !== 'string' || typeof result.url !== 'string') throw new Error('上傳結果讀取失敗，請重試。');
        attachments.push({ name: result.name, url: result.url });
        pendingFiles.shift();
        completed++;
        renderAttachments();
        renderPendingFiles();
        setBusy(true);
        byId('save-content').textContent = '正在上傳附件…';
      }
      message('upload-message', `本次已上傳 ${completed} 份附件，儲存內容後生效。`);
    } catch (error) {
      message('upload-message', `「${pendingFiles[0].name}」上傳未完成。${error.message} 本次已完成 ${completed} 份，尚有 ${pendingFiles.length} 份待上傳。`, true);
    } finally { setBusy(false); }
  }

  byId('retry-files').addEventListener('click', uploadPendingFiles);

  byId('content-form').addEventListener('submit', async event => {
    event.preventDefault();
    if (busy || pendingFiles.length) return;
    const body = values();
    if (body.kind === 'scholarship' && body.status === 'published' && !body.awards.length) {
      addAward();
      updateSaveState();
      byId('content-form').reportValidity();
      return;
    }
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

  function showSection(target) {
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
  }

  byId('management-nav').addEventListener('click', async event => {
    const target = event.target.closest('[data-section]');
    if (!target) return;
    if (section !== target.dataset.section && document.startViewTransition &&
        matchMedia('screen and (prefers-reduced-motion: no-preference)').matches) {
      const transition = document.startViewTransition(() => showSection(target));
      transition.ready.catch(() => {});
      await transition.updateCallbackDone;
    } else {
      showSection(target);
    }
    if (section === 'people') return;
    try { await loadEntries(); } catch (error) { message('content-message', error.message, true); }
  });
  byId('add-content').addEventListener('click', () => openEditor());
  byId('add-award').addEventListener('click', () => { addAward(); updateSaveState(); });
  byId('content-form').addEventListener('input', updateSaveState);
  byId('content-form').addEventListener('change', updateSaveState);
  byId('content-search').addEventListener('input', renderEntries);
  byId('content-status-filter').addEventListener('change', renderEntries);
  byId('clear-content-filters').addEventListener('click', () => {
    byId('content-search').value = '';
    byId('content-status-filter').value = 'all';
    renderEntries();
    byId('content-search').focus();
  });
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
  byId('confirm-discard').addEventListener('click', () => {
    pendingFiles = [];
    byId('content-dialog').close();
  });
  document.addEventListener('admin-auth', () => { resumeEditor ||= byId('content-dialog').open; });
  document.addEventListener('admin-ready', () => {
    loaded = false;
    entries = [];
    if (resumeEditor) {
      message('content-error', '');
      if (pendingFiles.length) message('upload-message', `已重新登入，尚有 ${pendingFiles.length} 份附件待上傳。請按「重試待上傳附件」繼續。`);
      byId('content-dialog').showModal();
      resumeEditor = false;
    }
    if (section !== 'people') byId('preview-link').href = section === 'scholarship' ? 'scholarships.html' : 'announcements.html';
    if (section !== 'people') loadEntries().catch(error => message('content-message', error.message, true));
  });
  window.addEventListener('beforeunload', event => {
    if ((byId('content-dialog').open || resumeEditor) && (busy || pendingFiles.length || snapshot !== JSON.stringify(values()))) { event.preventDefault(); event.returnValue = ''; }
  });
})();
