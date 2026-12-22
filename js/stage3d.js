/* Stra – 3D hero stage: orbiting mandala rings and rising diya sparks (the golden lotus is hidden with data-stage-nolotus).
   Three.js loads from a CDN after the page. If it cannot load, or WebGL is off, the page looks the same without it. */
const canvas = document.querySelector('.stage3d');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.classList.contains('a11y-still') || !!document.querySelector('[data-blog-post]');

// Three.js is fetched only after the page has fully loaded and the browser is idle, so it never slows the page down.
function boot() {
  import('https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js')
    .then((THREE) => { try { init(THREE); } catch (e) { canvas.remove(); } })
    .catch(() => canvas.remove());
}
function whenIdle() { (window.requestIdleCallback || ((f) => setTimeout(f, 200)))(boot, { timeout: 2000 }); }
if (canvas && reduced) canvas.remove();
if (canvas && !reduced) {
  if (document.readyState === 'complete') whenIdle();
  else window.addEventListener('load', whenIdle, { once: true });
}

function init(THREE) {
  const host = canvas.parentElement;
  const root = document.documentElement;
  const lite = canvas.dataset.scene === 'lite';
  const small = window.innerWidth < 760;

  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, small ? 1.5 : 2));
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
  camera.position.set(0, 0, 18);

  /* ---------- lights ---------- */
  scene.add(new THREE.AmbientLight(0xffffff, 0.75));
  const key = new THREE.DirectionalLight(0xfff1e0, 2.2);
  key.position.set(4, 9, 10);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xff8a3d, 1.6);
  rim.position.set(-6, 3, -8);
  scene.add(rim);
  const core = new THREE.PointLight(0xffa24a, 30, 14, 2);
  scene.add(core);

  /* ---------- lotus ---------- */
  const anchorGroup = new THREE.Group();      // follows the page element we sit behind
  const lotus = new THREE.Group();            // tilts with the pointer and spins on scroll
  anchorGroup.add(lotus);
  scene.add(anchorGroup);

  function petalGeometry(len, width, cup, curl) {
    const g = new THREE.PlaneGeometry(1, 1, 14, 22);
    const p = g.attributes.position;
    const colors = [];
    const base = new THREE.Color(0x8a2a04), tip = new THREE.Color(0xffdca8);
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i);              // -0.5 .. 0.5 across
      const v = p.getY(i) + 0.5;        // 0 .. 1 along
      const w = Math.sin(Math.PI * Math.pow(v, 0.75)) * width * (1 - 0.15 * v);
      const x = u * 2 * w;
      const y = v * len;
      const z = -cup * Math.pow(u * 2, 2) * w + curl * v * v * len;
      p.setXYZ(i, x, y, z);
      const c = base.clone().lerp(tip, Math.pow(v, 0.9));
      colors.push(c.r, c.g, c.b);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    g.computeVertexNormals();
    return g;
  }
  const petalMat = new THREE.MeshStandardMaterial({
    vertexColors: true, side: THREE.DoubleSide, roughness: 0.3, metalness: 0.6,
    emissive: 0x3a1200, emissiveIntensity: 0.6,
  });
  const layers = [
    { n: 11, len: 3.4, w: 0.62, tilt: 1.22, cup: 0.32, curl: 0.10, off: 0 },
    { n: 9,  len: 3.0, w: 0.60, tilt: 0.86, cup: 0.38, curl: 0.06, off: 0.35 },
    { n: 7,  len: 2.4, w: 0.55, tilt: 0.48, cup: 0.42, curl: -0.04, off: 0.15 },
    { n: 5,  len: 1.7, w: 0.48, tilt: 0.20, cup: 0.45, curl: -0.10, off: 0.6 },
  ];
  const petals = [];
  layers.forEach((L, li) => {
    const geo = petalGeometry(L.len, L.w, L.cup, L.curl);
    for (let i = 0; i < L.n; i++) {
      const pivot = new THREE.Object3D();
      pivot.rotation.y = (i / L.n) * Math.PI * 2 + L.off;
      const m = new THREE.Mesh(geo, petalMat);
      m.rotation.x = L.tilt;
      m.userData = { tilt: L.tilt, layer: li, phase: Math.random() * 6.28 };
      pivot.add(m);
      lotus.add(pivot);
      petals.push(m);
    }
  });
  // glowing seed at the heart of the lotus
  const bindu = new THREE.Mesh(
    new THREE.SphereGeometry(0.42, 32, 16),
    new THREE.MeshStandardMaterial({ color: 0xffd28a, emissive: 0xff8a2a, emissiveIntensity: 1.4, roughness: 0.3, metalness: 0.2 })
  );
  bindu.position.y = 0.35;
  lotus.add(bindu);
  core.position.set(0, 1.2, 0);
  lotus.add(core);

  /* soft halo sprite behind the bindu */
  const haloTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const x = c.getContext('2d');
    const gr = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,190,110,1)'); gr.addColorStop(0.35, 'rgba(255,120,40,.45)'); gr.addColorStop(1, 'rgba(255,100,20,0)');
    x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  halo.scale.set(7, 7, 1);
  halo.position.y = 0.8;
  lotus.add(halo);

  /* ---------- mandala rings with orbiting beads ---------- */
  const ringGroup = new THREE.Group();
  anchorGroup.add(ringGroup);
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xf38744, transparent: true, opacity: 0.55 });
  const beadMat = new THREE.MeshBasicMaterial({ color: 0xffc27a });
  const rings = [
    { r: 3.4, tx: 1.15, ty: 0.25, speed: 0.12, beads: 3 },
    { r: 4.0, tx: 1.32, ty: -0.45, speed: -0.08, beads: 2 },
    { r: 4.7, tx: 1.05, ty: 0.6, speed: 0.05, beads: 4 },
  ].map((d) => {
    const g = new THREE.Group();
    g.rotation.set(d.tx, d.ty, 0);
    const torus = new THREE.Mesh(new THREE.TorusGeometry(d.r, 0.012, 6, 220), ringMat);
    g.add(torus);
    const beads = [];
    for (let i = 0; i < d.beads; i++) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.07, 14, 10), beadMat);
      b.userData.a = (i / d.beads) * Math.PI * 2;
      g.add(b); beads.push(b);
    }
    ringGroup.add(g);
    return { g, d, beads };
  });
  // dotted mandala circle
  const dotsGeo = new THREE.BufferGeometry();
  const DOTS = 96, dotPos = new Float32Array(DOTS * 3);
  for (let i = 0; i < DOTS; i++) { const a = (i / DOTS) * Math.PI * 2; dotPos[i * 3] = Math.cos(a) * 4.3; dotPos[i * 3 + 1] = 0; dotPos[i * 3 + 2] = Math.sin(a) * 4.3; }
  dotsGeo.setAttribute('position', new THREE.BufferAttribute(dotPos, 3));
  const dots = new THREE.Points(dotsGeo, new THREE.PointsMaterial({ color: 0xffb36b, size: 0.09, transparent: true, opacity: 0.8 }));
  dots.position.y = 0.2;
  lotus.add(dots);

  /* ---------- rising diya sparks ---------- */
  const N = lite ? (small ? 90 : 160) : (small ? 160 : 380);
  const sg = new THREE.BufferGeometry();
  const sPos = new Float32Array(N * 3), sSeed = new Float32Array(N * 4);
  for (let i = 0; i < N; i++) {
    sPos[i * 3] = (Math.random() - 0.5) * 34;
    sPos[i * 3 + 1] = (Math.random() - 0.5) * 20;
    sPos[i * 3 + 2] = -8 + Math.random() * 12;
    sSeed[i * 4] = 0.35 + Math.random() * 0.9;   // rise speed
    sSeed[i * 4 + 1] = Math.random() * 6.28;     // phase
    sSeed[i * 4 + 2] = 0.6 + Math.random() * 1.6;// size
    sSeed[i * 4 + 3] = Math.random();            // colour mix
  }
  sg.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
  sg.setAttribute('seed', new THREE.BufferAttribute(sSeed, 4));
  const sparkMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uPR: { value: renderer.getPixelRatio() }, uLight: { value: 0 }, uWind: { value: 0 } },
    vertexShader: `attribute vec4 seed; uniform float uTime; uniform float uPR; uniform float uWind;
      varying float vA; varying float vMix;
      void main(){ vec3 p = position;
        p.y = mod(p.y + 10.0 + uTime * seed.x, 20.0) - 10.0;
        p.x += sin(uTime * 0.7 + seed.y) * 0.45 + uWind * (p.z + 8.0) * 0.08;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = seed.z * 26.0 * uPR / -mv.z;
        float edge = smoothstep(-10.0, -6.0, p.y) * (1.0 - smoothstep(6.0, 10.0, p.y));
        vA = edge * (0.55 + 0.45 * sin(uTime * 3.0 + seed.y * 4.0)); vMix = seed.w; }`,
    fragmentShader: `uniform float uLight; varying float vA; varying float vMix;
      void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.0, d);
        vec3 c = mix(vec3(1.0, 0.55, 0.15), vec3(1.0, 0.86, 0.55), vMix);
        vec3 cl = mix(vec3(0.85, 0.32, 0.03), vec3(0.95, 0.55, 0.18), vMix);
        c = mix(c, cl, uLight);
        gl_FragColor = vec4(c, a * vA * mix(1.0, 0.75, uLight)); }`,
  });
  const sparks = new THREE.Points(sg, sparkMat);
  scene.add(sparks);

  /* ---------- theme ---------- */
  function applyTheme() {
    const light = root.getAttribute('data-theme') === 'light';
    sparkMat.blending = light ? THREE.NormalBlending : THREE.AdditiveBlending;
    sparkMat.uniforms.uLight.value = light ? 1 : 0;
    sparkMat.needsUpdate = true;
    halo.material.blending = light ? THREE.NormalBlending : THREE.AdditiveBlending;
    halo.material.opacity = light ? 0.55 : 1;
    halo.material.needsUpdate = true;
    ringMat.color.set(light ? 0xd2611a : 0xf38744);
    ringMat.opacity = light ? 0.45 : 0.55;
    beadMat.color.set(light ? 0xc4500f : 0xffc27a);
    dots.material.color.set(light ? 0xd2611a : 0xffb36b);
    petalMat.emissiveIntensity = light ? 0.25 : 0.6;
  }
  applyTheme();
  new MutationObserver(applyTheme).observe(root, { attributes: true, attributeFilter: ['data-theme'] });

  /* ---------- layout: sit behind the anchor element ---------- */
  const anchor = host.querySelector('[data-stage-anchor]');
  // data-stage-calm: a smaller, slower lotus that stays in the background (the home hero, so the app stands out)
  const calm = !!(anchor && anchor.hasAttribute('data-stage-calm'));
  const k = calm ? 0.3 : 1;
  const noLotus = !!(anchor && anchor.hasAttribute('data-stage-nolotus'));
  // data-stage-nolotus: only the rings, dotted circle and sparks stay, as a soft background.
  // Behind a phone the phone fills the middle; on the other pages the rings are large and faint behind the title.
  const behindPhone = !!(anchor && anchor.dataset.stageAnchor === 'bottom');
  if (noLotus) {
    petals.forEach((m) => { m.visible = false; });
    bindu.visible = false; halo.visible = false; core.visible = false;
  }
  let worldW = 1, worldH = 1, baseScale = 1;
  function layout() {
    const r = host.getBoundingClientRect();
    const w = Math.max(1, canvas.clientWidth), h = Math.max(1, canvas.clientHeight);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    worldH = 2 * camera.position.z * Math.tan((camera.fov * Math.PI) / 360);
    worldW = worldH * camera.aspect;
    const cr = canvas.getBoundingClientRect();
    let cx = cr.left + w * 0.72, cy = cr.top + h * 0.55, aw = w * 0.35;
    if (anchor) {
      const a = anchor.getBoundingClientRect();
      cx = a.left + a.width / 2;
      cy = anchor.dataset.stageAnchor === 'bottom' ? a.bottom + a.height * 0.02 : a.top + a.height / 2;
      // with no lotus under the phone, the rings sit higher, behind its lower half
      if (noLotus && behindPhone) cy = a.top + a.height * 0.62;
      aw = a.width;
      // the hero lotus keeps a large size even when the banner is small
      if (anchor.dataset.stageAnchor === 'bottom') aw = Math.max(aw, Math.min(calm ? 240 : 460, w * 0.9));
    }
    anchorGroup.position.set(((cx - cr.left) / w - 0.5) * worldW, -((cy - cr.top) / h - 0.5) * worldH, 0);
    // a page can lower the smallest size with --stage-min on the anchor (the short legal heroes do)
    const minScale = (anchor && parseFloat(getComputedStyle(anchor).getPropertyValue('--stage-min'))) || 0.55;
    baseScale = Math.max(minScale, Math.min(lite ? 1.25 : 2.0, ((aw / w) * worldW) / (anchor && anchor.dataset.stageAnchor === 'bottom' ? 4.0 : 6.2)));
    anchorGroup.scale.setScalar(baseScale);
    void r;
  }
  layout();
  window.addEventListener('resize', layout);
  if ('ResizeObserver' in window) new ResizeObserver(layout).observe(host);

  /* ---------- interaction ---------- */
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  host.addEventListener('pointermove', (e) => {
    const r = host.getBoundingClientRect();
    pointer.tx = ((e.clientX - r.left) / r.width - 0.5) * 2;
    pointer.ty = ((e.clientY - r.top) / r.height - 0.5) * 2;
  });
  host.addEventListener('pointerleave', () => { pointer.tx = 0; pointer.ty = 0; });

  let visible = true, last = performance.now(), t = 0, scrollSpin = 0, lastScroll = window.scrollY, bloom = 0;
  if ('IntersectionObserver' in window) {
    new IntersectionObserver((en) => { visible = en[0].isIntersecting; start(); }).observe(host);
  }
  document.addEventListener('visibilitychange', start);
  // one drawing loop at a time: it stops off screen or in a hidden tab and starts again when needed
  let running = false;
  function start() { if (!running && visible && !document.hidden) { running = true; last = performance.now(); requestAnimationFrame(frame); } }

  function frame(now) {
    if (!visible || document.hidden) { running = false; return; }
    const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;

    // scroll gives the lotus a spin and opens it a little
    const sy = window.scrollY, ds = sy - lastScroll; lastScroll = sy;
    scrollSpin += ds * 0.0025 * k;
    scrollSpin *= 0.94;
    const hr = host.getBoundingClientRect();
    const progress = Math.min(1, Math.max(0, -hr.top / Math.max(1, hr.height)));
    bloom += ((t < 2.2 ? Math.min(1, t / 2.2) : 1) - bloom) * 0.08;   // petals open on load

    pointer.x += (pointer.tx - pointer.x) * 0.05;
    pointer.y += (pointer.ty - pointer.y) * 0.05;

    lotus.rotation.y += dt * (calm ? 0.08 : 0.18) + scrollSpin * 0.05;
    lotus.rotation.x = 0.42 + pointer.y * 0.18 * k + progress * 0.35;
    lotus.rotation.z = -pointer.x * 0.12 * k;
    lotus.position.y = Math.sin(t * 0.9) * 0.12;

    petals.forEach((m) => {
      const ud = m.userData;
      m.rotation.x = ud.tilt * (0.25 + 0.75 * bloom) + Math.sin(t * 1.1 + ud.phase) * 0.025 + progress * 0.25 * (ud.layer < 2 ? 1 : 0);
    });
    bindu.material.emissiveIntensity = 1.2 + Math.sin(t * 2.1) * 0.35;
    core.intensity = 26 + Math.sin(t * 2.1) * 8;
    halo.scale.setScalar(6.5 + Math.sin(t * 2.1) * 0.5);

    rings.forEach(({ g, d, beads }, i) => {
      g.rotation.z += dt * d.speed + scrollSpin * 0.01 * (i % 2 ? -1 : 1);
      g.rotation.x = d.tx + pointer.y * 0.12 * k;
      g.rotation.y = d.ty + pointer.x * 0.15 * k;
      beads.forEach((b) => { const a = b.userData.a + t * d.speed * 3; b.position.set(Math.cos(a) * d.r, Math.sin(a) * d.r, 0); });
    });
    ringGroup.scale.setScalar(1 + progress * 0.25);


    sparkMat.uniforms.uTime.value = t;
    sparkMat.uniforms.uWind.value += ((pointer.x * 0.8) - sparkMat.uniforms.uWind.value) * 0.03;

    camera.position.x = pointer.x * 0.8 * k;
    camera.position.y = -pointer.y * 0.5 * k - progress * 2;
    camera.lookAt(0, -progress * 1.2, 0);

    renderer.render(scene, camera);
    canvas.classList.add('is-on');
    requestAnimationFrame(frame);
  }
  start();
}
