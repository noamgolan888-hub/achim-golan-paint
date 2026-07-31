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

/* Hero "roller paints the wall" reveal, driven by scroll through the hero section */
const hero = document.getElementById('hero');
const heroPaint = document.getElementById('heroPaint');
const rollerWrap = document.getElementById('rollerWrap');

/* jagged brush-edge jitter (% of hero width) sampled top-to-bottom */
const EDGE_JITTER = [0, 3.4, -2.6, 4.2, -3.5, 2.8, -4.1, 3.1, -1.8, 2.4, 0];

function updateHeroPaint(scrollY){
  /* CSS fallback only — skipped once the WebGL hero (hero-paint.js) takes over */
  if (hero.classList.contains('webgl-active')) return;
  const heroHeight = hero.offsetHeight;
  const raw = scrollY / (heroHeight * 0.85);
  const progress = Math.max(0, Math.min(raw, 1));

  const baseX = progress * 100;
  const jaggedness = Math.min(1, progress * 3);
  const n = EDGE_JITTER.length;
  const points = ['0% 0%'];
  for (let i = 0; i < n; i++){
    const y = (i / (n - 1)) * 100;
    let x = baseX + EDGE_JITTER[i] * jaggedness;
    x = Math.max(0, Math.min(100, x));
    points.push(`${x}% ${y}%`);
  }
  points.push('0% 100%');
  const clip = `polygon(${points.join(', ')})`;
  heroPaint.style.clipPath = clip;
  heroPaint.style.webkitClipPath = clip;

  rollerWrap.style.left = `${baseX}%`;
  const wobble = Math.sin(progress * 24) * 4;
  rollerWrap.style.transform = `translate(-50%, -10%) rotate(${wobble}deg)`;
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

/* Before / after slider (shower renovation) */
const baSlider = document.getElementById('baSlider');
if (baSlider){
  const baBeforeWrap = document.getElementById('baBeforeWrap');
  const baBeforeImg = document.getElementById('baBeforeImg');
  const baHandle = document.getElementById('baHandle');
  let baDragging = false;

  function baSetPosition(clientX){
    const rect = baSlider.getBoundingClientRect();
    let pct = ((clientX - rect.left) / rect.width) * 100;
    pct = Math.max(4, Math.min(96, pct));
    const wrapPct = 100 - pct;
    baBeforeWrap.style.width = wrapPct + '%';
    baBeforeImg.style.width = (10000 / wrapPct) + '%';
    baHandle.style.left = pct + '%';
  }
  function baStart(e){ baDragging = true; baMove(e); }
  function baMove(e){
    if (!baDragging) return;
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    baSetPosition(clientX);
  }
  function baEnd(){ baDragging = false; }

  baHandle.addEventListener('mousedown', baStart);
  window.addEventListener('mousemove', baMove);
  window.addEventListener('mouseup', baEnd);
  baHandle.addEventListener('touchstart', baStart, { passive: true });
  window.addEventListener('touchmove', baMove, { passive: true });
  window.addEventListener('touchend', baEnd);
  baSlider.addEventListener('click', (e) => baSetPosition(e.clientX));
}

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
