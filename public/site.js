document.documentElement.classList.add('js');

const menuButton = document.querySelector('#menu-toggle');
const navigation = document.querySelector('#main-nav');

function closeMenu() {
  menuButton.setAttribute('aria-expanded', 'false');
  navigation.classList.remove('menu-open');
}

menuButton.addEventListener('click', () => {
  const expanded = menuButton.getAttribute('aria-expanded') === 'true';
  menuButton.setAttribute('aria-expanded', String(!expanded));
  navigation.classList.toggle('menu-open', !expanded);
});

navigation.addEventListener('keydown', event => {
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
  const destination = location.hash.startsWith('#notice/')
    ? `scholarships.html${location.hash}`
    : legacySections[location.hash];
  if (destination) location.replace(destination);
}

window.addEventListener('hashchange', redirectLegacySection);
redirectLegacySection();
