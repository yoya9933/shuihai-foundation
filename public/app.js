import { scholarshipRows, scholarshipDetails } from './content-view.js?v=4d6b53af7edc';

export function mountScholarships(signal) {
  const list = document.querySelector('#notice-list');
  const search = document.querySelector('#notice-search');
  const filters = [...document.querySelectorAll('[data-filter]')];
  const dialog = document.querySelector('#notice-dialog');
  let scholarships = [];
  let loaded = false;
  let activeFilter = 'all';
  let previousFocus;

  function renderScholarships() {
    if (!loaded) return;
    const query = search.value.trim().toLocaleLowerCase('zh-TW');
    const matches = scholarships.filter(item => (activeFilter === 'all' || item.levels.includes(activeFilter))
      && [item.title, item.subtitle, item.summary, item.overviewNote, ...item.eligibility, ...item.documents,
        ...item.awards.flatMap(award => [award.group, award.amount, award.places])].join(' ').toLocaleLowerCase('zh-TW').includes(query));
    list.innerHTML = scholarshipRows(matches, scholarships);
    document.querySelector('#results-count').textContent = `共 ${matches.length} 項獎學金`;
    document.querySelector('#empty-state').hidden = matches.length !== 0;
  }

  function selectFilter(value) {
    activeFilter = value;
    for (const button of filters) {
      button.classList.toggle('active', button.dataset.filter === value);
      button.setAttribute('aria-pressed', String(button.dataset.filter === value));
    }
    renderScholarships();
  }

  function syncNoticeDialog() {
    if (!loaded) return;
    const legacy = location.hash.startsWith('#notice/');
    if (!legacy && !location.hash.startsWith('#scholarship-')) {
      if (dialog.open) dialog.close();
      return;
    }
    const item = scholarships.find(entry => legacy
      ? location.hash.slice(8) === entry.id
      : location.hash.slice(1) === encodeURIComponent(entry.slug));
    if (item && legacy) history.replaceState(history.state, '', '#' + encodeURIComponent(item.slug));
    if (!dialog.open) previousFocus = document.activeElement;
    document.querySelector('#notice-detail').innerHTML = item ? scholarshipDetails(item)
      : '<h2 id="dialog-title">找不到此獎學金</h2><p>請返回列表查閱目前的獎學金。</p>';
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
  }

  function closeNotice() {
    dialog.close();
    history.replaceState(null, '', `${location.pathname}${location.search}#scholarships`);
    if (previousFocus?.isConnected) previousFocus.focus({ preventScroll: true });
  }
  for (const button of filters) button.addEventListener('click', () => selectFilter(button.dataset.filter));
  search.addEventListener('input', renderScholarships);
  document.querySelector('#reset-search').addEventListener('click', () => { search.value = ''; selectFilter('all'); search.focus(); });
  document.querySelectorAll('.close-dialog').forEach(button => button.addEventListener('click', closeNotice));
  dialog.addEventListener('cancel', event => { event.preventDefault(); closeNotice(); });
  dialog.addEventListener('click', event => { if (event.target === dialog) closeNotice(); });
  document.querySelector('#print-notice').addEventListener('click', () => window.print());
  window.addEventListener('hashchange', syncNoticeDialog, { signal });

  async function loadScholarships() {
    try {
      const response = await fetch('/api/content', { cache: 'no-store', signal });
      if (!response.ok) throw new Error();
      scholarships = (await response.json()).entries.filter(item => item.kind === 'scholarship');
      if (signal.aborted) return;
      document.querySelector('[data-filter="doctor"]').hidden = !scholarships.some(item => item.levels.includes('doctor'));
      loaded = true;
      renderScholarships();
      syncNoticeDialog();
    } catch {
      if (signal.aborted) return;
      document.querySelector('#results-count').textContent = '詳細資料載入失敗，請重新整理，或至文件下載頁查閱辦法。';
    }
  }
  loadScholarships();
}
