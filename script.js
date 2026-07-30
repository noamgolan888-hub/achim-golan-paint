document.getElementById('year').textContent = new Date().getFullYear();

/* Header shrink on scroll */
const header = document.getElementById('siteHeader');
const progressBar = document.getElementById('progressBar');

function onScroll(){
  const scrollY = window.scrollY || window.pageYOffset;
  header.classList.toggle('scrolled', scrollY > 40);

  const docHeight = document.documentElement.scrollHeight - window.innerHeight;
  const progress = docHeight > 0 ? Math.min(scrollY / docHeight, 1) : 0;
  progressBar.style.transform = `scaleX(${progress})`;

  updateHeroPaint(scrollY);
}

/* Hero "roller paints white" reveal, driven by scroll through the hero section */
const hero = document.getElementById('hero');
const heroWhite = document.getElementById('heroWhite');
const rollerWrap = document.getElementById('rollerWrap');

function updateHeroPaint(scrollY){
  const heroHeight = hero.offsetHeight;
  const raw = scrollY / (heroHeight * 0.85);
  const progress = Math.max(0, Math.min(raw, 1));

  const revealedPercent = progress * 100;
  heroWhite.style.clipPath = `inset(0 ${100 - revealedPercent}% 0 0)`;

  rollerWrap.style.right = `${revealedPercent}%`;
  const wobble = Math.sin(progress * 24) * 4;
  rollerWrap.style.transform = `translate(50%, -10%) rotate(${wobble}deg)`;
}

let ticking = false;
window.addEventListener('scroll', () => {
  if (!ticking){
    window.requestAnimationFrame(() => {
      onScroll();
      ticking = false;
    });
    ticking = true;
  }
}, { passive: true });

onScroll();

/* Reveal-on-scroll for sections */
const revealEls = document.querySelectorAll('.reveal');
const io = new IntersectionObserver((entries) => {
  entries.forEach(entry => {
    if (entry.isIntersecting){
      entry.target.classList.add('in-view');
      io.unobserve(entry.target);
    }
  });
}, { threshold: 0.15, rootMargin: '0px 0px -60px 0px' });

revealEls.forEach(el => io.observe(el));

/* Mobile nav toggle */
const navToggle = document.getElementById('navToggle');
const mainNav = document.querySelector('.main-nav');
navToggle.addEventListener('click', () => {
  const open = mainNav.classList.toggle('nav-open');
  navToggle.classList.toggle('active', open);
});

document.querySelectorAll('.main-nav a').forEach(link => {
  link.addEventListener('click', () => {
    mainNav.classList.remove('nav-open');
    navToggle.classList.remove('active');
  });
});
