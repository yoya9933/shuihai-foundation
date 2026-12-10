export const levelLabels = { bachelor: '大學部', master: '碩士班', doctor: '博士班' };
export const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
const e = escapeHtml;
const paragraphs = value => e(value).split(/\n\s*\n/).map(line => `<p>${line.replaceAll('\n', '<br>')}</p>`).join('');
const bullets = values => `<ul>${values.map(value => `<li>${e(value)}</li>`).join('')}</ul>`;

export function applicationPeriod(item) {
  if (!item.applicationStart) return '';
  const today = new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 10);
  const status = today < item.applicationStart ? '尚未開始' : today > item.applicationEnd ? '已截止' : '受理中';
  return `${item.applicationStart} ～ ${item.applicationEnd} · ${status}`;
}

export function attachmentLinks(files) {
  return files.map(file => `<a class="download-item" href="${e(file.url)}" download="${e(file.name)}"><span>${e(file.name)}</span><span class="file-type">下載</span></a>`).join('');
}

export function scholarshipRows(items) {
  return items.map(item => `<tr role="row">
    <th scope="row" role="rowheader"><a class="scholarship-title" href="#notice/${e(item.id)}">${e(item.title)}</a>
      ${item.revision ? `<span class="version">辦法版本 <time datetime="${e(item.revision)}">${e(item.revision)}</time></span>` : ''}
      ${item.applicationStart ? `<span class="version">${e(applicationPeriod(item))}</span>` : ''}</th>
    <td role="cell"><span class="mobile-cell-label" aria-hidden="true">申請對象</span>${item.awards.map(award => `<div class="award-line">${e(award.group)}</div>`).join('')}<p class="program-subtitle">${e(item.subtitle)}</p></td>
    <td class="award-cell" role="cell"><span class="mobile-cell-label" aria-hidden="true">每人每年金額</span>${item.awards.map(award => `<div class="award-line">${e(award.amount)}</div>`).join('')}</td>
    <td class="award-cell" role="cell"><span class="mobile-cell-label" aria-hidden="true">名額</span>${item.awards.map(award => `<div class="award-line">${e(award.places)}</div>`).join('')}</td>
  </tr>`).join('');
}

export function scholarshipDetails(item) {
  return `<span class="category">${e(item.subtitle)}</span><h2 id="dialog-title">${e(item.title)}</h2>
    <p class="detail-meta">${e(item.revisionLabel)} · 水海基金會</p><div class="detail-body">
    <p>${e(item.summary)}</p><h3>申請資格</h3>${bullets(item.eligibility)}
    <h3>獎學金金額與名額</h3><div class="table-scroll"><table><thead><tr><th>申請對象</th><th>獎勵金額</th><th>名額</th></tr></thead>
    <tbody>${item.awards.map(award => `<tr><td>${e(award.group)}</td><td>${e(award.amount)}</td><td>${e(award.places)}</td></tr>`).join('')}</tbody></table></div>
    ${bullets(item.notes)}<h3>應繳文件</h3>${bullets(item.documents)}
    <h3>申請期間與方式</h3>${item.applicationStart ? `<p class="application-period">${e(applicationPeriod(item))}</p>` : ''}
    ${paragraphs(item.applicationInstructions)}${item.applicationUrl ? `<p><a href="${e(item.applicationUrl)}" target="_blank" rel="noopener">取得申請表</a></p>` : ''}
    <h3>審查與頒獎</h3>${paragraphs(item.review)}${paragraphs(item.ceremony)}
    ${item.attachments.length ? `<h3>相關下載</h3>${attachmentLinks(item.attachments)}` : ''}</div>`;
}

function announcementOverview(items) {
  if (!items.length) return '<p class="panel-body">目前沒有公告。</p>';
  return `<ul class="announcement-list">${items.map(item => `<li><time datetime="${e(item.publication_date)}">${e(item.publication_date)}</time><div><span class="announcement-category">${e(item.category)}</span><a href="announcements.html?id=${e(item.id)}">${e(item.title)}</a></div></li>`).join('')}</ul>`;
}

function announcementsPage(items, params) {
  const id = params.get('id');
  if (id) {
    const item = items.find(entry => entry.id === id);
    const back = '<p class="announcement-back"><a href="announcements.html">返回公告列表</a></p>';
    if (!item) return `${back}<section class="panel"><div class="panel-body">此公告目前無法瀏覽。</div></section>`;
    return `${back}<article class="panel announcement" id="${e(item.id)}"><h2 class="panel-heading">${e(item.title)}</h2><div class="panel-body"><p class="detail-meta"><time datetime="${e(item.publication_date)}">${e(item.publication_date)}</time> · ${e(item.category)}</p><div class="announcement-body">${paragraphs(item.body)}</div>${item.attachments.length ? `<h3 class="subheading">相關附件</h3>${attachmentLinks(item.attachments)}` : ''}</div></article>`;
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
    overview: `<ul class="scholarship-overview">${scholarships.map(item => `<li><div><a href="scholarships.html#notice/${e(item.id)}">${e(item.title)}</a><p>${e(item.summary)}</p>${item.applicationStart ? `<p>${e(applicationPeriod(item))}</p>` : ''}</div><span class="overview-level">${item.levels.map(level => levelLabels[level]).join('、')}</span></li>`).join('')}</ul>`,
    rows: scholarshipRows(scholarships),
    count: `共 ${scholarships.length} 項獎學金`,
    downloads: attachmentLinks(scholarships.flatMap(item => item.attachments)),
    latest: `<section class="panel"><h2 class="panel-heading">最新公告</h2>${announcementOverview(announcements.slice(0, 5))}<div class="panel-actions"><a href="announcements.html">查看全部公告</a></div></section>`,
    announcements: announcementsPage(announcements, params),
    schedule: scholarships.map(item => `<tr><th scope="row"><a href="#notice/${e(item.id)}">${e(item.title)}</a></th><td>${item.applicationStart ? e(applicationPeriod(item)) : e(item.applicationInstructions)}</td></tr>`).join(''),
  };
  return template.replace(/<!-- content:(\w+) -->[\s\S]*?<!-- \/content -->/g, (_, key) => parts[key] ?? '');
}
