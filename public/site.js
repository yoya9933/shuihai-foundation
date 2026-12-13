document.documentElement.classList.add('js');

const menuButton = document.querySelector('#menu-toggle');
const mainNav = document.querySelector('#main-nav');

function closeMenu() {
  menuButton.setAttribute('aria-expanded', 'false');
  mainNav.classList.remove('menu-open');
}

menuButton.addEventListener('click', () => {
  const expanded = menuButton.getAttribute('aria-expanded') === 'true';
  menuButton.setAttribute('aria-expanded', String(!expanded));
  mainNav.classList.toggle('menu-open', !expanded);
});

mainNav.addEventListener('keydown', event => {
  if (event.key === 'Escape') {
    closeMenu();
    menuButton.focus();
  }
});

const legacySections = {
  '#announcements': 'scholarships.html#announcements',
  '#schedule': 'scholarships.html#schedule',
  '#guide': 'scholarships.html#guide',
  '#faq': 'scholarships.html#faq',
  '#downloads': 'downloads.html',
  '#about': 'about.html',
  '#organization': 'organization.html',
  '#charter': 'about.html#charter',
  '#researchers': 'researchers.html',
  '#lecturers': 'lecturers.html',
  '#contact': 'contact.html',
};

function redirectLegacySection() {
  if (document.body.dataset.page === 'about' && location.hash === '#organization') {
    location.replace('organization.html');
    return;
  }
  if (document.body.dataset.page !== 'home') return;
  const destination = /^#(?:notice\/|scholarship-)/.test(location.hash)
    ? `scholarships.html${location.hash}`
    : legacySections[location.hash];
  if (destination) location.replace(destination);
}

window.addEventListener('hashchange', redirectLegacySection);
redirectLegacySection();

let pageScope = new AbortController();

async function startPage(signal) {
  if (document.body.dataset.page !== 'scholarships') return;
  try {
    const { mountScholarships } = await import('./app.js?v=e200584912a0');
    if (!signal.aborted) mountScholarships(signal);
  } catch {
    if (!signal.aborted) document.querySelector('#results-count').textContent = '詳細資料載入失敗，請重新整理。';
  }
}

startPage(pageScope.signal);

// Only enhance public pages sharing this shell. Leave files, admin and anchors native.
const publicPath = /^\/(?:(?:index|about|announcements|charter|contact|downloads|lecturers|organization|personnel|researchers|scholarships)(?:\.html)?)?$/;
const siteScript = document.querySelector('script[src^="site.js"]').src;

async function navigatePage(event) {
  const { signal, destination } = event;
  try {
    // Keep the current page visible through the entire network request.
    const response = await fetch(destination.url, { signal, cache: 'no-store', headers: { Accept: 'text/html' } });
    if (!response.ok || response.redirected) throw new Error('Use regular navigation');
    const next = new DOMParser().parseFromString(await response.text(), 'text/html');
    if (signal.aborted) return;
    const parts = ['main#main', '.site-footer'];
    const activeLink = next.querySelector('#primary-links .nav-active');
    if (!next.body.dataset.page || !activeLink || parts.some(selector => !next.querySelector(selector))
        || next.querySelector('script[src^="site.js"]')?.src !== siteScript) {
      location.reload();
      return;
    }

    function swapPage() {
      if (signal.aborted) return;
      pageScope.abort();
      pageScope = new AbortController();
      closeMenu();
      for (const link of mainNav.querySelectorAll('#primary-links a')) {
        const active = link.href === activeLink.href;
        link.classList.toggle('nav-active', active);
        if (active && activeLink.hasAttribute('aria-current')) link.setAttribute('aria-current', activeLink.getAttribute('aria-current'));
        else link.removeAttribute('aria-current');
      }
      document.title = next.title;
      document.querySelector('meta[name="description"]').content = next.querySelector('meta[name="description"]').content;
      document.body.dataset.page = next.body.dataset.page;
      document.querySelector('#notice-dialog')?.remove();
      for (const selector of parts) document.querySelector(selector).replaceWith(next.querySelector(selector));
      const dialog = next.querySelector('#notice-dialog');
      if (dialog) document.body.append(dialog);
      startPage(pageScope.signal);
      event.scroll();
    }

    if (document.startViewTransition && matchMedia('screen and (prefers-reduced-motion: no-preference)').matches) {
      const transition = document.startViewTransition(swapPage);
      // A second click can skip the animation without cancelling the DOM update.
      transition.ready.catch(() => {});
      await transition.updateCallbackDone;
    } else {
      swapPage();
    }
  } catch {
    if (!signal.aborted) location.reload();
  }
}

window.navigation?.addEventListener('navigate', event => {
  if (!event.canIntercept || event.hashChange || event.downloadRequest != null ||
      event.formData || event.navigationType === 'reload') return;
  const url = new URL(event.destination.url);
  if (url.origin !== location.origin || !publicPath.test(url.pathname)) return;
  if (event.destination.sameDocument && url.pathname === location.pathname && url.search === location.search) return;
  event.intercept({ handler: () => navigatePage(event) });
});
