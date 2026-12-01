const levelLabels = { bachelor: '大學部', master: '碩士班' };
const list = document.querySelector('#notice-list');
const search = document.querySelector('#notice-search');
const filters = [...document.querySelectorAll('[data-filter]')];
const dialog = document.querySelector('#notice-dialog');
let activeFilter = 'all';
let previousFocus;

function selectFilter(value) {
  activeFilter = value;
  for (const button of filters) {
    const selected = button.dataset.filter === value;
    button.classList.toggle('active', selected);
    button.setAttribute('aria-pressed', String(selected));
  }
  renderScholarships();
}

function renderScholarships() {
  const query = search.value.trim().toLocaleLowerCase('zh-TW');
  const matches = scholarships.filter(scholarship => {
    const levelMatches = activeFilter === 'all' || scholarship.levels.includes(activeFilter);
    const searchableText = [scholarship.title, scholarship.subtitle, scholarship.summary, ...scholarship.eligibility, ...scholarship.documents].join(' ').toLocaleLowerCase('zh-TW');
    return levelMatches && searchableText.includes(query);
  });
  list.innerHTML = matches.map(scholarship => `<article class="notice-row">
    <div class="notice-date"><small>辦法版本</small><time datetime="${scholarship.revision}">${scholarship.revision.replaceAll('-', '.')}</time></div>
    <div class="notice-content"><div class="notice-topline">${scholarship.levels.map(level => `<span class="category">${levelLabels[level]}</span>`).join('')}</div>
      <h3 class="notice-title"><a href="#notice/${scholarship.id}">${scholarship.title} · ${scholarship.subtitle}</a></h3><p class="notice-description">${scholarship.summary}</p></div>
    <div class="notice-action"><span class="award-amount">${scholarship.amount}</span><a class="notice-read" href="#notice/${scholarship.id}" aria-label="閱讀辦法，${scholarship.title}">閱讀辦法</a></div>
  </article>`).join('');
  document.querySelector('#results-count').textContent = `共 ${matches.length} 項獎學金`;
  document.querySelector('#empty-state').hidden = matches.length !== 0;
}

function scholarshipDetails(scholarship) {
  return `<h3>申請資格</h3><ul>${scholarship.eligibility.map(item => `<li>${item}</li>`).join('')}</ul>
    <h3>獎學金金額與名額</h3><div class="table-scroll"><table><thead><tr><th scope="col">就學階段</th><th scope="col">獎勵金額</th><th scope="col">名額</th></tr></thead><tbody>${scholarship.awards.map(award => `<tr><td>${award.group}</td><td>${award.amount}</td><td>${award.places}</td></tr>`).join('')}</tbody></table></div><ul>${scholarship.notes.map(note => `<li>${note}</li>`).join('')}</ul>
    <h3>應繳文件</h3><ul>${scholarship.documents.map(item => `<li>${item}</li>`).join('')}</ul><p>申請表請依當年度通知，至指定系所網站的獎學金資訊區取得。</p>
    <h3>申請期間與方式</h3><p>原附件記載 10 月 5 日至 10 月 16 日，到指定系所辦公室提出申請，逾期不予受理。附件未標示適用學年度，當年度受理期間與窗口請以正式公告為準。</p>
    <h3>審查與頒獎</h3><p>${scholarship.review}</p><p>${scholarship.ceremony}</p>
    <h3>相關下載</h3><p><a href="assets/pdf/${scholarship.id}.pdf" download>頒發辦法與附件公告（匿名化 PDF）</a></p><p><a href="assets/document-checklist.txt" download>應備文件檢查清單（TXT）</a></p>`;
}

function syncNoticeDialog() {
  const noticeId = location.hash.startsWith('#notice/') ? location.hash.slice(8) : null;
  if (!noticeId) {
    if (dialog.open) dialog.close();
    return;
  }
  const scholarship = scholarships.find(item => item.id === noticeId);
  if (!dialog.open) previousFocus = document.activeElement;
  const detail = document.querySelector('#notice-detail');
  if (scholarship) {
    detail.innerHTML = `<span class="category">獎學金辦法</span><h2 id="dialog-title">${scholarship.title} · ${scholarship.subtitle}</h2><p class="detail-meta">${scholarship.revisionLabel} · 公益基金會 A</p><p class="detail-demo">當年度受理資訊待公告。此頁依提供辦法整理，機構、獎學金與人物名稱使用代稱。</p><div class="detail-body">${scholarshipDetails(scholarship)}</div>`;
  } else {
    detail.innerHTML = '<h2 id="dialog-title">找不到這則公告</h2><div class="detail-body"><p>此連結的內容已更新，請返回公告列表查閱目前的六項獎學金辦法。</p></div>';
  }
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
}

function closeNotice() {
  dialog.close();
  history.replaceState(null, '', `${location.pathname}${location.search}#announcements`);
  if (previousFocus?.isConnected && previousFocus !== document.body) previousFocus.focus({ preventScroll: true });
}

for (const button of filters) button.addEventListener('click', () => selectFilter(button.dataset.filter));
search.addEventListener('input', renderScholarships);
document.querySelector('#reset-search').addEventListener('click', () => {
  search.value = '';
  selectFilter('all');
  search.focus();
});
document.querySelector('#scholarship-downloads').innerHTML = scholarships.map(scholarship => `<a class="download-item" href="assets/pdf/${scholarship.id}.pdf" download><span class="file-icon" aria-hidden="true">文</span><span class="download-title">${scholarship.title}頒發辦法<small>${scholarship.subtitle} · 匿名化 PDF</small></span><span class="download-action">下載</span></a>`).join('');
document.querySelectorAll('.close-dialog').forEach(button => button.addEventListener('click', closeNotice));
dialog.addEventListener('cancel', event => { event.preventDefault(); closeNotice(); });
dialog.addEventListener('click', event => { if (event.target === dialog) closeNotice(); });
document.querySelector('#print-notice').addEventListener('click', () => window.print());
window.addEventListener('hashchange', syncNoticeDialog);

const menuToggle = document.querySelector('.menu-toggle');
const navigation = document.querySelector('#main-nav');
function closeMenu() {
  navigation.classList.remove('open');
  menuToggle.setAttribute('aria-expanded', 'false');
}
menuToggle.addEventListener('click', () => {
  const expanded = navigation.classList.toggle('open');
  menuToggle.setAttribute('aria-expanded', String(expanded));
});
navigation.querySelectorAll('a').forEach(link => link.addEventListener('click', closeMenu));
document.addEventListener('keydown', event => { if (event.key === 'Escape') closeMenu(); });
document.addEventListener('click', event => { if (!event.target.closest('.site-header')) closeMenu(); });
renderScholarships();
syncNoticeDialog();
