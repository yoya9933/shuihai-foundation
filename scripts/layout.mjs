// Build the shared public shell into every page, including direct visits without JS.
const foundation = '財團法人成大水利海洋研究發展文教基金會';
const pages = [
  ['index', '首頁'], ['about', '關於基金會'], ['scholarships', '獎學金'],
  ['announcements', '最新公告'], ['downloads', '文件下載'], ['contact', '聯絡我們'],
];
const aboutPages = [
  ['about', '基金會簡介'], ['organization', '組織架構'], ['personnel', '人員名單'],
  ['charter', '組織章程'],
];

function links(items, page, section) {
  return items.map(([id, name]) => {
    const current = id === page ? ' aria-current="page"' : id === section ? ' aria-current="location"' : '';
    const selected = id === section ? ' class="nav-active"' : '';
    return `<a href="${id}.html"${selected}${current}>${name}</a>`;
  }).join('\n');
}

const phone = '<a href="tel:+88662757575,63250,30">（06）2757575 <span>分機 63250 轉 30</span></a>';
const contactName = '<!-- personnel:contact --><!-- /personnel -->';
const address = '臺南市東區大學路一號 · 成大水利系';

export function publicPage(template, page) {
  const about = aboutPages.some(([id]) => id === page);
  const header = `<a class="skip-link" href="#main">跳至主要內容</a>
    <header class="site-header">
      <div class="container brand-row">
        <a href="index.html" class="brand" aria-label="${foundation}（簡稱水海基金會）首頁">
          <svg class="brand-mark" width="56" height="56" viewBox="0 0 52 52" aria-hidden="true">
            <rect width="52" height="52" fill="#13294B"/>
            <circle cx="26" cy="26" r="16" fill="none" stroke="#A8834A" stroke-width="2"/>
            <path d="M14 29c4-4 8 4 12 0s8 4 12 0" fill="none" stroke="#fff" stroke-width="2.4"/>
          </svg>
          <span class="brand-name">${foundation.replace('研究發展', '<span>研究發展</span>')}<small>（簡稱水海基金會）</small></span>
        </a>
      </div>
      <nav id="main-nav" aria-label="主要導覽">
        <div class="container menu-bar">
          <button id="menu-toggle" type="button" aria-expanded="false" aria-controls="primary-links">網站選單</button>
        </div>
        <div class="container nav-inner" id="primary-links">
          ${links(pages, page, about ? 'about' : page)}
        </div>
      </nav>
    </header>`;
  const contact = `<dl class="contact-details">
    <div><dt>聯絡人</dt><dd>${contactName}</dd></div>
    <div><dt>聯絡電話</dt><dd class="contact-options">
      <div>${phone}<small>若未自動轉接，請依語音提示輸入分機。</small></div>
      <a class="button button-secondary" href="tel:+88662757575">只撥總機</a>
    </dd></div>
    <div><dt>聯絡地址</dt><dd class="contact-options">
      <address>${address}<small>成功校區，近小東路側門</small></address>
      <a class="button button-secondary" href="https://web.hyd.ncku.edu.tw/?page_id=2328" target="_blank" rel="noopener">交通方式</a>
    </dd></div>
  </dl>`;
  const footer = `<footer class="site-footer">
      <div class="container footer-main">
        <span>© ${new Date().getUTCFullYear()} 水海基金會</span>
        ${page === 'contact' ? '' : `<address>${address}</address>
        <span>聯絡人　${contactName}</span><span>${phone}</span>`}
      </div>
    </footer>`;
  return template.replace('<!-- site:header -->', header)
    .replace('<!-- site:footer -->', footer)
    .replace('<!-- site:contact -->', contact)
    .replace('<!-- site:about -->', `<nav class="about-nav" aria-label="關於基金會">${links(aboutPages, page, page)}</nav>`);
}
