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
  list.innerHTML = matches.map(scholarship => `<tr role="row">
    <th scope="row" role="rowheader">
      <a class="scholarship-title" href="#notice/${scholarship.id}" aria-label="閱讀辦法，${scholarship.title}">${scholarship.title}</a>
      <span class="version">辦法版本 <time datetime="${scholarship.revision}">${scholarship.revision.replaceAll('-', '.')}</time></span>
    </th>
    <td role="cell"><span class="mobile-cell-label" aria-hidden="true">申請對象</span>${scholarship.awards.map(award => `<div class="award-line">${award.group}</div>`).join('')}<p class="program-subtitle">${scholarship.subtitle}</p></td>
    <td class="award-cell" role="cell"><span class="mobile-cell-label" aria-hidden="true">每人每年金額</span>${scholarship.awards.map((award, index) => `<div class="award-line">${scholarship.awards.length > 1 ? `<small>${levelLabels[scholarship.levels[index]]}</small>` : ''}${award.amount.replace('每名每年 ', '')}</div>`).join('')}</td>
    <td class="award-cell" role="cell"><span class="mobile-cell-label" aria-hidden="true">名額</span>${scholarship.awards.map((award, index) => `<div class="award-line">${scholarship.awards.length > 1 ? `<small>${levelLabels[scholarship.levels[index]]}</small>` : ''}${award.places}</div>`).join('')}</td>
  </tr>`).join('');
  document.querySelector('#results-count').textContent = `共 ${matches.length} 項獎學金`;
  document.querySelector('#empty-state').hidden = matches.length !== 0;
}

function scholarshipDetails(scholarship) {
  return `<h3>申請資格</h3><ul>${scholarship.eligibility.map(item => `<li>${item}</li>`).join('')}</ul>
    <h3>獎學金金額與名額</h3>
    <div class="table-scroll" role="region" aria-label="獎學金金額與名額" tabindex="0"><table><thead><tr><th scope="col">就學階段</th><th scope="col">獎勵金額</th><th scope="col">名額</th></tr></thead><tbody>${scholarship.awards.map(award => `<tr><td>${award.group}</td><td>${award.amount}</td><td>${award.places}</td></tr>`).join('')}</tbody></table></div>
    <ul>${scholarship.notes.map(note => `<li>${note}</li>`).join('')}</ul>
    <h3>應繳文件</h3><ul>${scholarship.documents.map(item => `<li>${item}</li>`).join('')}</ul><p>申請表請至成大水利系網站「公告訊息／獎學金資訊／水利基金會獎學金／申請表格下載」取得。</p>
    <h3>申請期間與方式</h3><p>辦法所列申請期間為 10 月 5 日至 10 月 16 日，請將申請文件送交成大水利系辦公室，逾期不予受理。</p>
    <h3>審查與頒獎</h3><p>${scholarship.review}</p><p>${scholarship.ceremony}</p>
    <h3>相關下載</h3><p><a href="assets/documents/${encodeURIComponent(scholarship.file)}" download="${scholarship.file}">${scholarship.file}</a></p>`;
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
    detail.innerHTML = `<span class="category">${scholarship.subtitle}</span><h2 id="dialog-title">${scholarship.title}</h2><p class="detail-meta">${scholarship.revisionLabel} · 水海基金會</p><div class="detail-body">${scholarshipDetails(scholarship)}</div>`;
  } else {
    detail.innerHTML = '<h2 id="dialog-title">找不到這則公告</h2><div class="detail-body"><p>此連結的內容已更新，請返回列表查閱目前的六項獎學金辦法。</p></div>';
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

document.querySelectorAll('.close-dialog').forEach(button => button.addEventListener('click', closeNotice));
dialog.addEventListener('cancel', event => { event.preventDefault(); closeNotice(); });
dialog.addEventListener('click', event => { if (event.target === dialog) closeNotice(); });
document.querySelector('#print-notice').addEventListener('click', () => window.print());
window.addEventListener('hashchange', syncNoticeDialog);
renderScholarships();
syncNoticeDialog();
