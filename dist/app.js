const notices = [
  {
    id: 'learning-115', date: '2026-11-26', category: 'application', pinned: true,
    title: '115 學年度向學獎學金開放申請',
    description: '大專院校在學學生適用，每名獎助新臺幣 20,000 元。',
    start: '2026-11-26T00:00:00+08:00', deadline: '2026-12-20T23:59:59+08:00',
    body: `<h3>申請期間</h3><p>2026 年 11 月 26 日至 12 月 20 日，截止時間為臺灣時間 23 時 59 分。紙本送件以郵戳日期為憑。</p>
      <h3>申請資格</h3><ul><li>具國內大專院校正式學籍，於申請時仍在學。</li><li>前一學年度學業平均成績達 80 分，或班級排名前 30%。</li><li>願意於獲獎後提供一份學習計畫或心得。</li></ul>
      <h3>獎助金額與名額</h3><p>每名新臺幣 20,000 元，示範名額共 20 名。審查項目包含學習表現、學習計畫與家庭經濟狀況。</p>
      <h3>應備文件</h3><ol><li>填寫完整並簽名的申請表。</li><li>在學證明或已完成當學期註冊的學生證影本。</li><li>前一學年度成績單。</li><li>500 字以內的學習計畫。</li><li>如申請經濟需求優先審查，檢附相關證明。</li></ol>
      <h3>送件與後續時程</h3><p>示範方式為紙本郵寄至「示範市示範區公益路 00 號，公益基金會 A 獎學金承辦窗口」。這是虛構地址，請勿實際寄件。</p><p>預計於 2027 年 1 月 15 日公告審查結果。若收到補件通知，請於通知後 7 日內補齊。</p>`,
  },
  {
    id: 'support-115', date: '2026-11-20', category: 'application',
    title: '115 學年度安心助學金申請公告',
    description: '支持高中職與大專學生的學習需要，每名補助新臺幣 12,000 元。',
    start: '2026-11-20T00:00:00+08:00', deadline: '2026-12-15T23:59:59+08:00',
    body: `<h3>申請期間</h3><p>2026 年 11 月 20 日至 12 月 15 日，截止時間為臺灣時間 23 時 59 分。紙本送件以郵戳日期為憑。</p>
      <h3>申請資格</h3><ul><li>具高中職或大專院校正式學籍，並已完成當學期註冊。</li><li>因家庭經濟因素，需要學費、教材或交通支援。</li><li>檢附師長推薦說明及經濟狀況證明。</li></ul>
      <h3>補助金額與名額</h3><p>每名新臺幣 12,000 元，示範名額共 15 名。以家庭經濟狀況及學習需求作為審查依據。</p>
      <h3>應備文件</h3><ol><li>申請表與學習需求說明。</li><li>當學期在學證明。</li><li>家庭經濟狀況證明。</li><li>師長推薦說明。</li></ol>
      <h3>送件方式與結果</h3><p>示範收件地址為「示範市示範區公益路 00 號」。此為虛構地址，請勿實際寄件。預計於 2027 年 1 月 10 日公布結果，接獲補件通知者於 7 日內補齊。</p>`,
  },
  {
    id: 'documents-115', date: '2026-11-18', category: 'guide',
    title: '申請文件準備與送件注意事項',
    description: '申請表、證明文件與送件方式，申請前請逐項確認。',
    body: `<h3>下載與填寫</h3><p>請先確認申請項目，再下載申請表範本。填寫姓名、就讀學校與聯絡方式等欄位，並依各項簡章備齊附件。</p>
      <h3>送件前檢查</h3><ul><li>申請項目與學年度是否正確。</li><li>申請表是否填寫完整並簽名。</li><li>證明文件是否清晰、有效。</li><li>申請期限與收件方式是否確認。</li><li>是否保留寄件憑證及完整申請資料副本。</li></ul>
      <h3>示範收件資訊</h3><p>公益基金會 A，服務專員 A。地址為示範市示範區公益路 00 號。以上資料全部虛構，展示網站無實際收件服務。</p>
      <h3>補件說明</h3><p>示範規則為通知後 7 日內補件。各項獎助學金若另有規定，請依該項公告辦理。</p>`,
  },
  {
    id: 'results-114', date: '2026-11-10', category: 'result',
    title: '114 學年度向學獎學金審查結果公告',
    description: '以申請編號查閱示範審查結果及後續確認事項。',
    body: `<h3>審查結果</h3><p>下列為虛構申請編號，示範以編號查詢結果的呈現方式。</p><table><thead><tr><th scope="col">示範申請編號</th><th scope="col">審查結果</th></tr></thead><tbody><tr><td>DEMO-114-001</td><td>錄取</td></tr><tr><td>DEMO-114-002</td><td>錄取</td></tr><tr><td>DEMO-114-003</td><td>備取 1</td></tr></tbody></table>
      <h3>後續確認</h3><p>示範錄取者應於公告後 14 日內依承辦通知完成資料確認。此頁為版型展示，無實際獲獎者、通知或獎助金撥付。</p>`,
  },
  {
    id: 'faq-115', date: '2026-11-05', category: 'guide',
    title: '獎助學金申請常見問題與資格說明',
    description: '就學階段、重複申請與成績證明等常見問題整理。',
    body: `<h3>可以同時申請兩項獎助學金嗎？</h3><p>本示範規則允許同時申請向學獎學金與安心助學金，但同一學年度至多獲一項補助，依申請人的志願與審查結果確認。</p>
      <h3>新生可以申請嗎？</h3><p>向學獎學金需提供前一學年度成績，新生可提供前一就學階段的成績證明。安心助學金依就學與經濟需求條件審查。</p>
      <h3>文件需要正本嗎？</h3><p>本示範採清晰影本送件，審查時可能請申請人提供正本核對。請依正式上線後發布的簡章辦理。</p>
      <h3>在網站哪裡提出申請？</h3><p>網站提供公告查詢與文件下載，示範流程以紙本送件呈現。展示網站無實際受理申請。</p>`,
  },
  {
    id: 'archive-114', date: '2025-10-01', category: 'archive',
    title: '114 學年度向學獎學金申請公告',
    description: '歷年申請資訊，供查閱當年度資格與申請方式。',
    start: '2025-10-01T00:00:00+08:00', deadline: '2025-11-15T23:59:59+08:00',
    body: `<h3>受理狀態</h3><p>本項示範公告已截止，申請期間為 2025 年 10 月 1 日至 11 月 15 日。</p>
      <h3>當年度方案</h3><p>提供大專院校在學學生申請，每名獎助新臺幣 20,000 元，示範名額 20 名。需備妥申請表、在學證明、成績單及學習計畫。</p>
      <h3>查詢本期公告</h3><p>請返回公告列表並選擇「開放申請」，查看目前受理的獎助學金。</p>`,
  },
];

const categoryLabels = { application: '獎學金申請', guide: '申請須知', result: '結果公告', archive: '歷年公告' };
const list = document.querySelector('#notice-list');
const search = document.querySelector('#notice-search');
const filters = [...document.querySelectorAll('[data-filter]')];
const dialog = document.querySelector('#notice-dialog');
let activeFilter = 'all';
let previousFocus;

function isOpen(notice) {
  const now = Date.now();
  return notice.category === 'application' && now >= Date.parse(notice.start) && now <= Date.parse(notice.deadline);
}

function statusLabel(notice) {
  if (!notice.deadline) return categoryLabels[notice.category];
  if (isOpen(notice)) return '開放申請';
  return Date.now() < Date.parse(notice.start) ? '即將開放' : '已截止';
}

function selectFilter(value) {
  activeFilter = value;
  for (const button of filters) {
    const selected = button.dataset.filter === value;
    button.classList.toggle('active', selected);
    button.setAttribute('aria-pressed', String(selected));
  }
  renderNotices();
}

function renderNotices() {
  const query = search.value.trim().toLocaleLowerCase('zh-TW');
  const matches = notices.filter(notice => {
    let categoryMatches = activeFilter === 'all' || notice.category === activeFilter;
    if (activeFilter === 'open') categoryMatches = isOpen(notice);
    if (activeFilter === 'archive') {
      const expiredApplication = notice.category === 'application' && Date.now() > Date.parse(notice.deadline);
      categoryMatches = notice.category === 'archive' || expiredApplication;
    }
    const searchableText = `${notice.title} ${notice.description} ${categoryLabels[notice.category]}`.toLocaleLowerCase('zh-TW');
    return categoryMatches && searchableText.includes(query);
  });
  list.innerHTML = matches.map(notice => `<article class="notice-row">
    <time class="notice-date" datetime="${notice.date}">${notice.date.replaceAll('-', '.')}</time>
    <div class="notice-content"><div class="notice-topline"><span class="category category-${notice.category}">${statusLabel(notice)}</span>${notice.pinned ? '<span class="pinned-label">置頂公告</span>' : ''}</div>
      <h3 class="notice-title"><a href="#notice/${notice.id}">${notice.title}</a></h3><p class="notice-description">${notice.description}</p></div>
    <div class="notice-action">${notice.deadline ? `<span class="deadline">${notice.deadline.slice(5, 10).replace('-', '/')} 截止${isOpen(notice) ? '' : ' · ' + statusLabel(notice)}</span>` : ''}<a class="notice-read" href="#notice/${notice.id}" aria-label="閱讀公告，${notice.title}">閱讀公告</a></div>
  </article>`).join('');
  document.querySelector('#results-count').textContent = `共 ${matches.length} 則公告`;
  document.querySelector('#empty-state').hidden = matches.length !== 0;
  document.querySelector('#featured-status').textContent = statusLabel(notices[0]);
}

function syncNoticeDialog() {
  const noticeId = location.hash.startsWith('#notice/') ? location.hash.slice(8) : null;
  const notice = notices.find(item => item.id === noticeId);
  if (!noticeId) {
    if (dialog.open) dialog.close();
    return;
  }
  if (!dialog.open) previousFocus = document.activeElement;
  const detail = document.querySelector('#notice-detail');
  if (notice) {
    detail.innerHTML = `<span class="category category-${notice.category}">${statusLabel(notice)}</span><h2 id="dialog-title">${notice.title}</h2><p class="detail-meta">公告日期 ${notice.date.replaceAll('-', '.')} · 公益基金會 A</p><p class="detail-demo">此為虛構示範公告，金額、資格、日期與收件資訊皆為展示資料。</p><div class="detail-body">${notice.body}${notice.category === 'application' || notice.category === 'guide' ? '<h3>相關下載</h3><p><a href="assets/application-template.txt" download>申請表範本（TXT）</a>　<a href="assets/document-checklist.txt" download>應備文件清單（TXT）</a></p>' : ''}</div>`;
  } else {
    detail.innerHTML = '<h2 id="dialog-title">找不到這則公告</h2><div class="detail-body"><p>公告連結可能已失效，請返回公告列表查閱。</p></div>';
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
search.addEventListener('input', renderNotices);
document.querySelector('#reset-search').addEventListener('click', () => {
  search.value = '';
  selectFilter('all');
  search.focus();
});
document.querySelector('#view-results').addEventListener('click', () => {
  search.value = '';
  selectFilter('result');
  document.querySelector('#announcements').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  filters.find(button => button.dataset.filter === 'result').focus({ preventScroll: true });
});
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
document.addEventListener('visibilitychange', () => { if (!document.hidden) renderNotices(); });
renderNotices();
syncNoticeDialog();
