export const levelLabels = { bachelor: '大學部', master: '碩士班', doctor: '博士班' };
export const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
const e = escapeHtml;
const paragraphs = value => e(value).split(/\n\s*\n/).map(line => `<p>${line.replaceAll('\n', '<br>')}</p>`).join('');
const bullets = values => `<ul>${values.map(value => `<li>${e(value)}</li>`).join('')}</ul>`;

const departmentForms = 'https://web.hyd.ncku.edu.tw/?page_id=15009';
const announcement115 = 'https://web.hyd.ncku.edu.tw/?p=18563';
const noticePdf115 = 'https://web.hyd.ncku.edu.tw/wp-content/uploads/2026/10/115學年度水利_基金會獎學金公告.pdf';
const mailbox115 = '成大水利系辦公室的「基金會獎學金信箱」';
const office115 = '水利系館 3 樓 4647 室';
export const instructions115 = `請將填妥的申請表與應繳文件以紙本投入${mailbox115}。系辦位於成功校區，近小東路側門。逾期不受理。\n獎學金洽詢處位於${office115}。`;
const formFiles = {
  bachelor: ['大學部', '2023/09/成大水利海洋研究發展文教基金會獎學金申請表格學士班用'],
  dayu: ['大禹獎學金（碩士班）', '2022/10/基金會獎學金表格-大禹獎學金-碩士班專用-111'],
  cai: ['蔡柏棋技師獎學金', '2026/10/蔡柏棋獎學金申請表格-115'],
  huimin: ['惠民實業獎學金', '2022/10/基金會獎學金表格-惠民實業股獎學金_111'],
};
const forms115 = {
  'scholarship-a': ['bachelor', 'dayu'], 'scholarship-b': ['bachelor'],
  'scholarship-c': ['cai'], 'scholarship-d': ['bachelor'],
  'scholarship-e': ['bachelor'], 'scholarship-f': ['huimin'],
};

function officialPeriod(item) {
  return Object.hasOwn(forms115, item.id) && item.applicationStart === '2026-10-05' && item.applicationEnd === '2026-10-16';
}

// Never substitute the original locations for an editor's own instructions.
function usesOffice115(item) {
  return officialPeriod(item) && item.applicationInstructions === instructions115;
}

function submissionLocations() {
  return `<dl class="contact-details submission-locations">
    <div><dt>紙本送件</dt><dd>請將申請表及應繳文件投入${mailbox115}。逾期不受理。</dd></div>
    <div><dt>洽詢處</dt><dd>${office115}</dd></div>
  </dl>`;
}

function sharedSubmission(items) {
  return sharedPeriod(items) && items.every(item => item.applicationInstructions === items[0].applicationInstructions);
}

function contactSubmission(items) {
  const first = items[0];
  if (!first?.applicationInstructions || !sharedSubmission(items)) return '';
  const original = items.every(usesOffice115);
  return `<section class="panel" aria-labelledby="submission-title">
    <h2 class="panel-heading" id="submission-title">${original ? '115 年度獎學金' : '獎學金送件方式'} ${statusBadge(first)}</h2>
    ${original ? submissionLocations() : `<div class="panel-body announcement-body">${paragraphs(first.applicationInstructions)}</div>`}
    ${first.applicationStart && first.applicationEnd ? `<div class="submission-source">申請期間 ${dateRange(first)}
      ${original ? `<a href="${announcement115}" target="_blank" rel="noopener">水利系申請公告</a>` : ''}</div>` : ''}
  </section>`;
}

function delivery(item) {
  if (!usesOffice115(item)) return paragraphs(item.applicationInstructions);
  return `${submissionLocations()}<p>系辦位於成功校區，近小東路側門。<a href="contact.html#contact">承辦人電話與交通方式</a></p>`;
}

function formLinks(items, showCoverage = false) {
  const forms = new Map();
  for (const item of items) {
    if (!item.applicationUrl) continue;
    if (officialPeriod(item) && item.applicationUrl === departmentForms) {
      for (const key of forms115[item.id]) {
        if (forms.has(key)) continue;
        const [name, path] = formFiles[key];
        const shared = showCoverage && key === 'bachelor'
          ? items.filter(entry => officialPeriod(entry) && entry.applicationUrl === departmentForms && forms115[entry.id].includes(key))
          : [];
        const file = 'https://web.hyd.ncku.edu.tw/wp-content/uploads/' + encodeURI(path);
        forms.set(key, `<div class="form-download"><span class="form-title">${name}申請表${shared.length ? `<small>適用於${shared.map(entry => e(entry.title)).join('、')}</small>` : ''}</span>
          <span><a href="${file}.doc" aria-label="${name}申請表 Word">Word</a>
          <a href="${file}.odt" aria-label="${name}申請表 ODT">ODT</a></span></div>`);
      }
      continue;
    }
    try {
      const url = new URL(item.applicationUrl);
      if (url.protocol !== 'https:' || url.username || url.password) continue;
      forms.set(url.href, `<a class="download-item" href="${e(url.href)}" target="_blank" rel="noopener">${url.href === departmentForms ? '成大水利系獎學金申請表' : e(item.title)}<span class="file-type">取得申請表</span></a>`);
    } catch { /* Draft URLs may be incomplete. */ }
  }
  return [...forms.values()].join('');
}

const taiwanToday = () => new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 10);
export function applicationStatus(item, today = taiwanToday()) {
  if (!item.applicationStart || !item.applicationEnd) return '申請日期未公告';
  return today < item.applicationStart ? '即將開放' : today > item.applicationEnd ? '已截止' : '開放中';
}

function statusBadge(item) {
  const status = applicationStatus(item);
  return `<span class="status-badge${status === '開放中' ? ' is-open' : ''}">${status}</span>`;
}

const date = value => `<time datetime="${e(value)}">${e(value.replaceAll('-', '/'))}</time>`;
const dateRange = item => `<span>${date(item.applicationStart)} 至 ${date(item.applicationEnd)}</span>`;

function periodLabel(item) {
  if (!item.applicationStart || !item.applicationEnd) return statusBadge(item);
  return `<span class="period-label">${statusBadge(item)}${dateRange(item)}</span>`;
}

function sharedPeriod(items) {
  return items.every(item => item.applicationStart === items[0].applicationStart && item.applicationEnd === items[0].applicationEnd);
}

function awardGroup(award, multiple) {
  const level = multiple && Object.values(levelLabels).find(label => award.group.includes(label));
  return `<div class="award-group">${level ? `<h4>${level}</h4>` : ''}
    <dl class="award-facts">
      <div><dt>對象</dt><dd>${e(award.group)}</dd></div>
      <div><dt>金額</dt><dd>${e(award.amount)}</dd></div>
      <div><dt>名額</dt><dd>${e(award.places)}</dd></div>
    </dl></div>`;
}

function overview(items) {
  if (!items.length) return '<p class="panel panel-body">目前沒有獎學金項目。</p>';
  const commonPeriod = sharedPeriod(items);
  return `<ul class="scholarship-overview">${items.map(item => `<li>
    <div class="award-heading"><span>${item.levels.map(level => levelLabels[level]).join('、')}</span>
      <h3><a href="scholarships.html#${encodeURIComponent(item.slug)}">${e(item.title)}</a></h3></div>
    <div class="award-groups">${item.awards.map(award => awardGroup(award, item.awards.length > 1)).join('')}</div>
    ${item.overviewNote ? `<dl class="award-note"><dt>備註</dt><dd>${e(item.overviewNote)}</dd></dl>` : ''}
    ${commonPeriod ? '' : `<div class="award-period">${periodLabel(item)}</div>`}
  </li>`).join('')}</ul>`;
}

function results115(items) {
  if (!items.every(officialPeriod) || taiwanToday() < '2026-10-30') return '';
  return `<div class="period-event"><strong>審查結果</strong>
    <span>${date('2026-10-30')} 公布</span>
    <a href="https://web.hyd.ncku.edu.tw/?p=18829" target="_blank" rel="noopener">查看獲獎名單</a></div>`;
}

function periodOverview(items) {
  if (!items.length) return '';
  const first = items[0];
  if (!sharedPeriod(items)) return '<p class="period-summary">各項受理時間不同，請查看各獎學金的申請期間。</p>';
  const source = items.every(officialPeriod) ? `<a href="${announcement115}" target="_blank" rel="noopener">水利系公告</a>` : '';
  return `<div class="period-summary">
    <div class="period-event"><strong>申請期間 ${statusBadge(first)}</strong>
      ${first.applicationStart && first.applicationEnd ? dateRange(first) : ''}${source}</div>
    ${results115(items)}</div>`;
}

function steps(items) {
  if (!items.length) return '';
  const closed = items.every(item => applicationStatus(item) === '已截止');
  const paper = items.every(usesOffice115);
  return `<section class="home-application" aria-labelledby="steps-heading">
    <div><h3 id="steps-heading">申請方式</h3>${closed ? '<p>供下次申請參考</p>' : ''}</div>
    <ol class="home-steps">
      <li><a href="scholarships.html#eligibility">查看申請資格</a></li>
      <li><a href="downloads.html#forms">下載申請表</a></li>
      <li><a href="scholarships.html#schedule">${paper ? '紙本送件' : '確認繳交方式'}</a></li>
    </ol>
    ${paper ? `<p>請將申請表及應繳文件投入${mailbox115}。<a href="contact.html#contact">系辦位置與聯絡方式（成功校區）</a></p>` : ''}
  </section>`;
}

function requirements(item) {
  return `${item.eligibility.length ? `<h3>申請資格</h3>${bullets(item.eligibility)}` : ''}
    ${item.documents.length ? `<h3>應繳文件</h3>${bullets(item.documents)}` : ''}`;
}

function eligibilityList(items) {
  return items.map(item => `<details class="requirements">
    <summary>${e(item.title)}<span aria-hidden="true">+</span></summary>
    <div class="detail-body">${requirements(item)}
    ${item.overviewNote ? `<p>備註　${e(item.overviewNote)}</p>` : ''}
    <a href="#${encodeURIComponent(item.slug)}">查看金額、申請表與繳交方式</a></div></details>`).join('');
}

function schedule(items) {
  if (!items.length) return '<p>目前沒有獎學金項目。</p>';
  const first = items[0];
  if (sharedSubmission(items)) {
    return `${first.applicationStart && first.applicationEnd ? `<p>申請期間　${dateRange(first)}</p>` : ''}
      ${delivery(first)}
      ${items.every(officialPeriod) ? `<p>115 年度頒獎時間為 ${date('2026-11-07')} 上午。<a href="${announcement115}" target="_blank" rel="noopener">水利系公告</a></p>` : ''}`;
  }
  return `<div class="table-scroll" role="region" aria-label="獎學金辦理時程" tabindex="0">
    <table class="schedule-table"><thead><tr><th scope="col">辦理項目</th><th scope="col">申請期間與方式</th></tr></thead>
      <tbody>${items.map(item => `<tr><th scope="row"><a href="#${encodeURIComponent(item.slug)}">${e(item.title)}</a></th>
        <td>${periodLabel(item)}${paragraphs(item.applicationInstructions)}</td></tr>`).join('')}</tbody>
    </table></div>`;
}

export function attachmentLinks(files) {
  return files.map(file => `<a class="download-item" href="${e(file.url)}" download="${e(file.name)}"><span>${e(file.name)}</span><span class="file-type">下載</span></a>`).join('');
}

export function scholarshipRows(items, allItems = items) {
  const commonPeriod = sharedPeriod(allItems);
  return items.map(item => item.awards.map((award, index) => `<tr role="row"${index ? ' class="award-continuation"' : ''}>
    ${index ? '' : `<th scope="row" role="rowheader" rowspan="${item.awards.length}"><a class="scholarship-title" href="#${encodeURIComponent(item.slug)}">${e(item.title)}</a>
      ${item.revision ? `<span class="version">辦法版本 <time datetime="${e(item.revision)}">${e(item.revision)}</time></span>` : ''}
      ${commonPeriod ? '' : `<span class="version">${periodLabel(item)}</span>`}</th>`}
    <td role="cell"><span class="mobile-cell-label" aria-hidden="true">申請對象</span>${e(award.group)}</td>
    <td class="award-cell" role="cell"><span class="mobile-cell-label" aria-hidden="true">每人每年金額</span>${e(award.amount)}</td>
    <td class="award-cell" role="cell"><span class="mobile-cell-label" aria-hidden="true">名額</span>${e(award.places)}</td>
  </tr>`).join('')).join('');
}

export function scholarshipDetails(item, titleId = 'dialog-title') {
  const forms = formLinks([item]);
  return `${item.subtitle ? `<span class="category">${e(item.subtitle)}</span>` : ''}<h2 id="${e(titleId)}">${e(item.title)}</h2>
    <p class="detail-meta">${e([item.revisionLabel, '水海基金會'].filter(Boolean).join(' · '))}</p><div class="detail-body">
    <div class="detail-period">${periodLabel(item)}${officialPeriod(item) ? `<a href="${announcement115}" target="_blank" rel="noopener">水利系公告</a>` : ''}</div>
    ${item.summary ? `<p>${e(item.summary)}</p>` : ''}${requirements(item)}
    ${item.awards.length ? `<h3>獎學金金額與名額</h3><div class="table-scroll"><table><thead><tr><th>申請對象</th><th>獎勵金額</th><th>名額</th></tr></thead>
    <tbody>${item.awards.map(award => `<tr><td>${e(award.group)}</td><td>${e(award.amount)}</td><td>${e(award.places)}</td></tr>`).join('')}</tbody></table></div>` : ''}
    ${item.notes.length ? bullets(item.notes) : ''}
    ${forms ? `<h3>下載申請表</h3>${forms}` : ''}
    ${item.applicationInstructions ? '<h3>繳交方式</h3>' + delivery(item)
      : '<p>請依公告方式送件，或<a href="contact.html">聯絡基金會</a>確認。</p>'}
    <p class="submission-note">本站不收取申請資料。</p>
    ${item.review || item.ceremony ? `<h3>審查與頒獎</h3>${item.review ? paragraphs(item.review) : ''}${item.ceremony ? paragraphs(item.ceremony) : ''}` : ''}
    ${item.attachments.length ? `<h3>相關下載</h3>${attachmentLinks(item.attachments)}` : ''}</div>`;
}

export function announcementDetails(item, titleId = 'announcement-title') {
  return `<article class="panel announcement" id="${e(item.id)}"><h2 class="panel-heading" id="${e(titleId)}">${e(item.title)}</h2><div class="panel-body"><p class="detail-meta"><time datetime="${e(item.publication_date)}">${e(item.publication_date)}</time> · ${e(item.category)}</p><div class="announcement-body">${paragraphs(item.body)}</div>${item.attachments.length ? `<h3 class="subheading">相關附件</h3>${attachmentLinks(item.attachments)}` : ''}</div></article>`;
}

function announcementOverview(items) {
  return `<ul class="announcement-list">${items.map(item => `<li><time datetime="${e(item.publication_date)}">${e(item.publication_date)}</time><div><span class="announcement-category">${e(item.category)}</span><a href="announcements.html?id=${e(item.id)}">${e(item.title)}</a></div></li>`).join('')}</ul>`;
}

function announcementsPage(items, params) {
  const id = params.get('id');
  if (id) {
    const item = items.find(entry => entry.id === id);
    const back = '<p class="announcement-back"><a href="announcements.html">返回公告列表</a></p>';
    if (!item) return `${back}<section class="panel"><div class="panel-body">此公告目前無法瀏覽。</div></section>`;
    return back + announcementDetails(item);
  }
  const query = (params.get('q') || '').slice(0, 200).trim();
  const category = params.get('category') || '';
  const categories = [...new Set(items.map(item => item.category))];
  const visible = items.filter(item => (!category || item.category === category)
    && [item.title, item.body, item.category].join(' ').toLocaleLowerCase().includes(query.toLocaleLowerCase()));
  return `<section class="panel"><form class="announcement-search" action="announcements.html" method="get">
    <div><label for="announcement-query">搜尋公告</label><input id="announcement-query" type="search" name="q" maxlength="200" value="${e(query)}" placeholder="輸入標題或關鍵字"></div>
    <div><label for="announcement-category">公告分類</label><select id="announcement-category" name="category"><option value="">全部公告</option>${categories.map(value => `<option value="${e(value)}"${value === category ? ' selected' : ''}>${e(value)}</option>`).join('')}</select></div>
    <button class="button button-primary" type="submit">搜尋</button>${query || category ? '<a href="announcements.html">清除篩選</a>' : ''}</form>
    <p class="announcement-count">共 ${visible.length} 則公告</p>${visible.length ? announcementOverview(visible) : '<p class="panel-body">目前沒有符合條件的公告。</p>'}</section>`;
}

export function renderContent(template, entries, params = new URLSearchParams()) {
  const scholarships = entries.filter(item => item.kind === 'scholarship');
  const announcements = entries.filter(item => item.kind === 'announcement');
  const parts = {
    overview: () => overview(scholarships),
    period: () => periodOverview(scholarships),
    steps: () => steps(scholarships),
    submission: () => contactSubmission(scholarships),
    eligibility: () => eligibilityList(scholarships),
    forms: () => `<section id="forms" class="panel"><h2 class="panel-heading">獎學金申請表</h2>
      ${scholarships.length && scholarships.every(officialPeriod) ? `<p class="forms-notice">115 年度申請期間　${dateRange(scholarships[0])}<a href="${noticePdf115}" target="_blank" rel="noopener">查看水利系申請公告（PDF）</a></p>` : ''}
      ${formLinks(scholarships, true) || '<p class="panel-body">請依各項獎學金的公告取得申請表。</p>'}</section>`,
    rows: () => scholarshipRows(scholarships),
    count: () => `共 ${scholarships.length} 項獎學金`,
    downloads: () => attachmentLinks(scholarships.flatMap(item => item.attachments)),
    latest: () => announcements.length ? `<section class="panel"><h2 class="panel-heading">最新公告</h2>${announcementOverview(announcements.slice(0, 5))}<div class="panel-actions"><a href="announcements.html">查看全部公告</a></div></section>` : '',
    announcements: () => announcementsPage(announcements, params),
    schedule: () => schedule(scholarships),
  };
  return template.replace(/<!-- content:(\w+) -->[\s\S]*?<!-- \/content -->/g, (_, key) => parts[key]?.() ?? '');
}
