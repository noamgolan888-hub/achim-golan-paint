import * as THREE from 'three';

const hero = document.getElementById('hero');
const canvas = document.getElementById('heroCanvas');

function hasWebGL(){
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl') || c.getContext('experimental-webgl')));
  } catch (e) {
    return false;
  }
}

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

if (!reduceMotion && hero && canvas && hasWebGL() && window.gsap && window.ScrollTrigger) {
  try {
    initHeroPaint();
  } catch (err) {
    console.warn('Hero WebGL paint effect failed to initialize, using CSS fallback.', err);
  }
}

function initHeroPaint(){
  const gsap = window.gsap;
  const ScrollTrigger = window.ScrollTrigger;
  gsap.registerPlugin(ScrollTrigger);

  const COLORS = {
    orange: '#e46a4d',
    gold: '#d9a441',
    teal: '#2f8f7a',
    wallTop: '#dbd8d2',
    wallBottom: '#b6b0a5',
  };

  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
  camera.position.set(0, 0, 10);

  scene.add(new THREE.AmbientLight(0xffffff, 0.75));
  const keyLight = new THREE.DirectionalLight(0xffffff, 1.0);
  keyLight.position.set(3, 5, 6);
  scene.add(keyLight);
  const fillLight = new THREE.DirectionalLight(0xfff2df, 0.4);
  fillLight.position.set(-4, -2, 3);
  scene.add(fillLight);

  /* ---- procedural textures (wall + paint) ---- */
  function makeCanvasTexture(draw, w, h){
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  const TEX_SIZE = 512;

  const wallTexture = makeCanvasTexture((ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, COLORS.wallTop);
    g.addColorStop(1, COLORS.wallBottom);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    const img = ctx.getImageData(0, 0, w, h);
    for (let i = 0; i < img.data.length; i += 4) {
      const n = (Math.random() - 0.5) * 16;
      img.data[i] += n;
      img.data[i + 1] += n;
      img.data[i + 2] += n;
    }
    ctx.putImageData(img, 0, 0);
  }, TEX_SIZE, TEX_SIZE);

  const paintTexture = makeCanvasTexture((ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, COLORS.orange);
    g.addColorStop(0.5, COLORS.gold);
    g.addColorStop(1, COLORS.teal);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }, TEX_SIZE, TEX_SIZE);

  /* ---- mask canvas: accumulates the brush trail, sampled as a texture ---- */
  const maskCanvas = document.createElement('canvas');
  const maskCtx = maskCanvas.getContext('2d');
  const maskTexture = new THREE.CanvasTexture(maskCanvas);

  const material = new THREE.ShaderMaterial({
    uniforms: {
      uWall: { value: wallTexture },
      uPaint: { value: paintTexture },
      uMask: { value: maskTexture },
    },
    vertexShader: `
      varying vec2 vUv;
      void main(){
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      uniform sampler2D uWall;
      uniform sampler2D uPaint;
      uniform sampler2D uMask;
      void main(){
        float m = texture2D(uMask, vUv).r;
        vec3 wall = texture2D(uWall, vUv).rgb;
        vec3 paint = texture2D(uPaint, vUv).rgb;
        float edge = smoothstep(0.0, 1.0, m);
        vec3 color = mix(wall, paint, edge);
        /* subtle wet sheen right at the painted edge */
        float sheen = smoothstep(0.35, 0.5, m) * (1.0 - smoothstep(0.5, 0.7, m));
        color += sheen * 0.12;
        gl_FragColor = vec4(color, 1.0);
      }
    `,
  });

  const bgMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material);
  scene.add(bgMesh);

  /* ---- simple 3D roller: barrel + handle ---- */
  const roller = new THREE.Group();
  const barrel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.34, 0.34, 1.5, 24),
    new THREE.MeshStandardMaterial({ color: 0xf4b942, roughness: 0.6, metalness: 0.05 })
  );
  barrel.rotation.z = Math.PI / 2;
  roller.add(barrel);
  const handle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.055, 1.7, 12),
    new THREE.MeshStandardMaterial({ color: 0x5b4636, roughness: 0.5 })
  );
  handle.position.set(0, 1.0, 0);
  roller.add(handle);
  const cage = new THREE.Mesh(
    new THREE.TorusGeometry(0.4, 0.03, 8, 16, Math.PI),
    new THREE.MeshStandardMaterial({ color: 0xcfc7b8, roughness: 0.5 })
  );
  cage.rotation.z = Math.PI / 2;
  cage.position.y = 0.35;
  roller.add(cage);
  scene.add(roller);

  /* ---- layout helpers ---- */
  let planeW = 1, planeH = 1;

  function currentPlaneSize(){
    const dist = camera.position.z - bgMesh.position.z;
    const vFov = (camera.fov * Math.PI) / 180;
    const h = 2 * Math.tan(vFov / 2) * dist;
    const w = h * camera.aspect;
    return { w, h };
  }

  function resize(){
    const rect = hero.getBoundingClientRect();
    const w = Math.max(1, rect.width);
    const h = Math.max(1, rect.height);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();

    const size = currentPlaneSize();
    planeW = size.w; planeH = size.h;
    bgMesh.scale.set(planeW, planeH, 1);

    maskCanvas.width = Math.max(64, Math.round(w / 2));
    maskCanvas.height = Math.max(64, Math.round(h / 2));
    redrawMask(renderedProgress);
  }

  /* ---- brush path: a roller sweeping back and forth, top to bottom ---- */
  const SWEEPS = 3;
  function brushPoint(p){
    const t = Math.max(0, Math.min(1, p)) * SWEEPS;
    let row = Math.floor(t);
    if (row >= SWEEPS) row = SWEEPS - 1;
    const localT = Math.min(1, t - row);
    const goingRight = row % 2 === 0;
    const x = goingRight ? localT : 1 - localT;
    const y = (row + 0.5) / SWEEPS;
    return { x, y, facingRight: goingRight };
  }

  let lastDrawnProgress = -1;
  function redrawMask(progress){
    const w = maskCanvas.width, h = maskCanvas.height;
    maskCtx.clearRect(0, 0, w, h);
    const steps = Math.max(2, Math.ceil(progress * 220) + 1);
    const radius = h / (SWEEPS * 1.85);
    for (let i = 0; i <= steps; i++){
      const p = (i / steps) * progress;
      const pt = brushPoint(p);
      const cx = pt.x * w, cy = pt.y * h;
      const grad = maskCtx.createRadialGradient(cx, cy, 0, cx, cy, radius);
      grad.addColorStop(0, 'rgba(255,255,255,1)');
      grad.addColorStop(0.82, 'rgba(255,255,255,1)');
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      maskCtx.fillStyle = grad;
      maskCtx.beginPath();
      maskCtx.arc(cx, cy, radius, 0, Math.PI * 2);
      maskCtx.fill();
    }
    maskTexture.needsUpdate = true;
    lastDrawnProgress = progress;
  }

  function updateRoller(progress){
    const pt = brushPoint(progress);
    const ndcX = (pt.x - 0.5) * 2;
    const ndcY = -(pt.y - 0.5) * 2;
    roller.position.set((ndcX * planeW) / 2, (ndcY * planeH) / 2, 1.3);
    roller.rotation.y = pt.facingRight ? 0 : Math.PI;
    roller.rotation.x = progress * Math.PI * 6;
    roller.rotation.z = Math.sin(progress * 30) * 0.05;
  }

  /* ---- scroll sync: pin the hero in place while the wall gets painted ---- */
  let targetProgress = 0;
  ScrollTrigger.create({
    trigger: hero,
    start: 'top top',
    end: () => '+=' + Math.round(window.innerHeight * 3.2),
    pin: true,
    pinSpacing: true,
    anticipatePin: 1,
    scrub: 0.6,
    onUpdate(self){ targetProgress = self.progress; },
  });

  let renderedProgress = 0;
  let rafId = null;
  let isVisible = true;

  function tick(){
    renderedProgress += (targetProgress - renderedProgress) * 0.18;
    if (Math.abs(renderedProgress - lastDrawnProgress) > 0.0015) {
      redrawMask(renderedProgress);
    }
    updateRoller(renderedProgress);
    renderer.render(scene, camera);
    rafId = isVisible ? requestAnimationFrame(tick) : null;
  }

  const io = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      isVisible = entry.isIntersecting;
      if (isVisible && !rafId) tick();
    });
  }, { threshold: 0 });
  io.observe(hero);

  let resizeTimer = null;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(resize, 120);
  });

  resize();
  hero.classList.add('webgl-active');
  tick();
}
