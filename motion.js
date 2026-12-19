const siteHeader = document.querySelector('.site-header');
const menuToggle = document.querySelector('.menu-toggle');
const mobileMenu = matchMedia('(max-width: 1050px)');
const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
const sectionLinks = [...document.querySelectorAll('.site-nav a')];
const sections = sectionLinks.map((link) => document.querySelector(link.hash));

function closeMenu() {
  menuToggle.setAttribute('aria-expanded', 'false');
}

menuToggle.addEventListener('click', () => {
  const expanded = menuToggle.getAttribute('aria-expanded') === 'true';
  menuToggle.setAttribute('aria-expanded', String(!expanded));
});

siteHeader.addEventListener('click', ({ target }) => {
  if (target.closest('a')) closeMenu();
});

document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape' || menuToggle.getAttribute('aria-expanded') !== 'true') return;
  closeMenu();
  menuToggle.focus();
});

mobileMenu.addEventListener('change', closeMenu);

let pending = false;
function updateNavigation() {
  pending = false;
  const line = window.innerHeight * .42;
  const active = sections.findLastIndex((section) => section.getBoundingClientRect().top <= line);
  sectionLinks.forEach((link, index) => {
    if (index === active) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  });
}
function requestNavigation() {
  if (pending) return;
  pending = true;
  requestAnimationFrame(updateNavigation);
}

window.addEventListener('scroll', requestNavigation, { passive: true });
window.addEventListener('resize', requestNavigation);
requestNavigation();

if (!motionPreference.matches && 'IntersectionObserver' in window) {
  const reveal = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add('entering');
      reveal.unobserve(entry.target);
    });
  }, { threshold: .12 });
  document.querySelectorAll('[data-reveal]').forEach((element) => reveal.observe(element));
}
