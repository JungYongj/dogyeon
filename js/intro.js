/* 법무사사무소 도견 — 인트로: 메타세쿼이아 길을 걷는 사람
   Canvas로 원근 투영한 가로수길을 그리고, 끝에 소실점의 빛에서 화면이 열린다. */
(function () {
  'use strict';

  var root = document.documentElement;
  var intro = document.getElementById('intro');
  if (!intro) { root.classList.remove('intro-on'); return; }

  var main = document.getElementById('main');
  var skipLink = document.querySelector('.skip-link');
  var resizeHandler = null, keyHandler = null;

  function finish() {
    if (resizeHandler) window.removeEventListener('resize', resizeHandler);
    if (keyHandler) document.removeEventListener('keydown', keyHandler);
    setInert(false);
    root.classList.remove('intro-on', 'intro-running');
    if (intro.parentNode) intro.parentNode.removeChild(intro);
    document.dispatchEvent(new CustomEvent('intro:done'));
  }

  // 인트로가 덮고 있는 동안 뒤쪽 페이지에 Tab 포커스가 가지 않도록
  function setInert(v) {
    [main, document.querySelector('.site-header'), document.querySelector('.site-footer'), skipLink].forEach(function (el) {
      if (el) el.inert = v;
    });
  }

  // 모션 줄이기 설정 사용자, 또는 주소에 ?nointro 를 붙이면(개발·테스트용) 인트로 생략
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || /[?&]nointro\b/.test(location.search)) { finish(); return; }

  var canvas = intro.querySelector('canvas');
  var ctx = canvas.getContext && canvas.getContext('2d');
  if (!ctx) { finish(); return; }

  /* ---------- 설정 ---------- */
  var DURATION = 3.9;      // 걷는 장면 길이(초)
  var EXIT = 1.6;          // 열리는 연출 길이(초)
  var SPEED = 2.6;         // 걷는 속도(m/s, 카메라)
  var CAM_H = 1.6;         // 카메라 높이(m)
  var ROAD = 2.6;          // 길 반폭(m)
  var SPACING = 3.4;       // 나무 간격(m)
  var COUNT = 30;          // 한쪽 나무 수
  var SKY_FOG = [242, 196, 140];

  var W, H, dpr, cx, hy, f;
  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth; H = window.innerHeight;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cx = W / 2;
    hy = H * 0.47;
    f = Math.max(H * 0.95, W * 0.55);
  }
  resize();
  resizeHandler = resize;
  window.addEventListener('resize', resizeHandler);

  /* ---------- 유틸 ---------- */
  var seed = 1234567;
  function rnd() { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }
  function hex(h) { return [parseInt(h.substr(1, 2), 16), parseInt(h.substr(3, 2), 16), parseInt(h.substr(5, 2), 16)]; }
  function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function rgb(c, a) { return 'rgba(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ',' + (a == null ? 1 : a) + ')'; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function ease(t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }

  var TREE_COLORS = ['#a4532a', '#b8642f', '#c7793a', '#8e4524', '#9c5a2c', '#b06a34', '#7c6a33'].map(hex);

  /* ---------- 나무 ---------- */
  function makeTree(side, z) {
    var jag = [];
    for (var i = 0; i < 24; i++) jag.push(rnd());
    return {
      side: side,
      x: side * (ROAD + 1.3 + rnd() * 0.9),
      z: z,
      h: 17 + rnd() * 9,
      w: 2.6 + rnd() * 1.2,
      color: TREE_COLORS[(rnd() * TREE_COLORS.length) | 0],
      jag: jag
    };
  }
  var trees = [];
  var LEN = COUNT * SPACING;
  for (var i = 0; i < COUNT; i++) {
    trees.push(makeTree(-1, 1 + i * SPACING + rnd() * 0.8));
    trees.push(makeTree(1, 1 + i * SPACING + SPACING * 0.5 + rnd() * 0.8));
  }

  /* 길 위 낙엽(월드 좌표) */
  var groundLeaves = [];
  for (i = 0; i < 160; i++) groundLeaves.push({ x: (rnd() * 2 - 1) * (ROAD + 0.6), z: 0.6 + rnd() * 60, c: TREE_COLORS[(rnd() * 5) | 0], r: rnd() });

  /* 흩날리는 낙엽(화면 좌표) */
  var flying = [];
  for (i = 0; i < 38; i++) flying.push(newFlying(true));
  function newFlying(init) {
    return {
      x: rnd() * 1.2 - 0.1, y: init ? rnd() : -0.05 - rnd() * 0.2,
      vy: 0.035 + rnd() * 0.06, vx: -0.02 + rnd() * 0.03,
      s: 3 + rnd() * 6, rot: rnd() * 6.28, vr: (rnd() - .5) * 3,
      sw: rnd() * 6.28, c: TREE_COLORS[(rnd() * 6) | 0]
    };
  }

  /* ---------- 투영 ---------- */
  function scaleAt(z) { return f / z; }
  function groundY(z) { return hy + CAM_H * f / z; }

  /* ---------- 그리기 ---------- */
  function drawSky(t) {
    var g = ctx.createLinearGradient(0, 0, 0, hy);
    g.addColorStop(0, '#e9b98a');
    g.addColorStop(0.45, '#f3cf9c');
    g.addColorStop(1, '#fbe3b6');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, hy + 2);

    // 태양 & 빛무리
    var sy = hy - H * 0.035;
    var r = Math.max(W, H) * 0.75;
    var sg = ctx.createRadialGradient(cx, sy, 0, cx, sy, r);
    sg.addColorStop(0, 'rgba(255,248,225,1)');
    sg.addColorStop(0.06, 'rgba(255,236,190,.95)');
    sg.addColorStop(0.25, 'rgba(255,205,140,.45)');
    sg.addColorStop(1, 'rgba(255,190,120,0)');
    ctx.fillStyle = sg;
    ctx.fillRect(0, 0, W, H);

    // 빛줄기
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (var k = 0; k < 9; k++) {
      var a = -Math.PI / 2 + (k - 4) * 0.32 + Math.sin(t * 0.35 + k) * 0.05;
      var spread = 0.045 + (k % 3) * 0.02;
      ctx.beginPath();
      ctx.moveTo(cx, sy);
      ctx.lineTo(cx + Math.cos(a - spread) * r * 1.4, sy + Math.sin(a - spread) * r * 1.4);
      ctx.lineTo(cx + Math.cos(a + spread) * r * 1.4, sy + Math.sin(a + spread) * r * 1.4);
      ctx.closePath();
      ctx.fillStyle = 'rgba(255,230,180,' + (0.05 + 0.03 * Math.sin(t * 0.8 + k * 1.7)) + ')';
      ctx.fill();
    }
    ctx.restore();
  }

  function drawGround() {
    // 풀밭
    var g = ctx.createLinearGradient(0, hy, 0, H);
    g.addColorStop(0, '#c99a5e');
    g.addColorStop(0.12, '#8a6a3a');
    g.addColorStop(1, '#3f3a20');
    ctx.fillStyle = g;
    ctx.fillRect(0, hy, W, H - hy);

    // 길
    var bottomS = (H - hy) / CAM_H;
    var rg = ctx.createLinearGradient(0, hy, 0, H);
    rg.addColorStop(0, '#fbe2b2');
    rg.addColorStop(0.25, '#e8c48c');
    rg.addColorStop(1, '#b78a58');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.moveTo(cx - 0.5, hy);
    ctx.lineTo(cx + 0.5, hy);
    ctx.lineTo(cx + ROAD * bottomS, H);
    ctx.lineTo(cx - ROAD * bottomS, H);
    ctx.closePath();
    ctx.fill();

    // 길 가장자리
    ctx.strokeStyle = 'rgba(110,80,45,.35)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(cx, hy); ctx.lineTo(cx - ROAD * bottomS, H);
    ctx.moveTo(cx, hy); ctx.lineTo(cx + ROAD * bottomS, H);
    ctx.stroke();
  }

  function drawTreeShadows() {
    // 나무 사이로 들어오는 빛 → 길을 가로지르는 그림자 띠
    for (var i = 0; i < trees.length; i++) {
      var t = trees[i];
      if (t.side > 0 || t.z < 0.9 || t.z > 45) continue;
      var z1 = t.z, z2 = t.z + 1.1;
      var y1 = groundY(z1), y2 = groundY(z2);
      var s1 = scaleAt(z1) * (ROAD + 0.4), s2 = scaleAt(z2) * (ROAD + 0.4);
      ctx.beginPath();
      ctx.moveTo(cx - s1, y1); ctx.lineTo(cx + s1, y1);
      ctx.lineTo(cx + s2, y2); ctx.lineTo(cx - s2, y2);
      ctx.closePath();
      ctx.fillStyle = 'rgba(90,50,20,' + (0.14 * (1 - z1 / 45)) + ')';
      ctx.fill();
    }
  }

  function drawGroundLeaves() {
    for (var i = 0; i < groundLeaves.length; i++) {
      var l = groundLeaves[i];
      if (l.z < 0.6) continue;
      var s = scaleAt(l.z);
      var x = cx + l.x * s, y = groundY(l.z);
      if (y > H + 10) continue;
      var r = Math.max(0.6, 0.07 * s);
      ctx.fillStyle = rgb(mix(l.c, SKY_FOG, clamp(l.z / 50, 0, 0.8)), 0.75);
      ctx.beginPath();
      ctx.ellipse(x, y, r * 1.6, r * 0.6, l.r * 3, 0, 6.283);
      ctx.fill();
    }
  }

  function drawTree(t) {
    if (t.z < 0.5) return;
    var s = scaleAt(t.z);
    var x = cx + t.x * s;
    var gy = groundY(t.z);
    var fog = clamp(Math.pow(t.z / 85, 1.1), 0, 0.88);
    var hw = t.w / 2 * s;
    if (x + hw < -50 || x - hw > W + 50) return;

    // 줄기
    var tw = Math.max(1, 0.32 * s);
    ctx.fillStyle = rgb(mix([70, 38, 20], SKY_FOG, fog));
    ctx.fillRect(x - tw / 2, gy - t.h * 0.4 * s, tw, t.h * 0.4 * s);

    // 수관(뾰족한 원뿔 + 들쭉날쭉한 가장자리)
    var top = gy - t.h * s;
    var base = gy - t.h * 0.1 * s;
    var col = mix(t.color, SKY_FOG, fog);
    var lit = mix(col, [255, 214, 150], 0.35);
    var dark = mix(col, [40, 20, 10], 0.25);
    var gr = ctx.createLinearGradient(x - hw, 0, x + hw, 0);
    if (t.side < 0) { gr.addColorStop(0, rgb(dark)); gr.addColorStop(1, rgb(lit)); }
    else { gr.addColorStop(0, rgb(lit)); gr.addColorStop(1, rgb(dark)); }
    ctx.fillStyle = gr;

    // 메타세쿼이아: 가늘고 긴 원뿔, 잔가지 층이 부드럽게 겹친 실루엣
    var n = t.jag.length / 2;
    var ch = base - top;
    function half(p) { return hw * Math.pow(p, 0.72) * (1 - Math.pow(1 - p, 6) * 0.15); }
    ctx.beginPath();
    ctx.moveTo(x, top - ch * 0.01);
    for (var k = 1; k <= n; k++) {
      var p0 = (k - 1) / n, p1 = k / n;
      var y0 = top + ch * p0, y1 = top + ch * p1;
      var out = half(p1) * (0.96 + t.jag[k - 1] * 0.1);
      ctx.quadraticCurveTo(x + out * 1.02, y0 + (y1 - y0) * 0.75, x + out, y1);
      if (k < n) ctx.lineTo(x + half(p1) * 0.93, y1 + ch * 0.004);
    }
    ctx.quadraticCurveTo(x, base + ch * 0.04, x - half(1) * (0.96 + t.jag[n] * 0.1), base);
    for (k = n - 1; k >= 0; k--) {
      p0 = k / n; p1 = (k + 1) / n;
      y0 = top + ch * p0; y1 = top + ch * p1;
      if (k < n - 1) ctx.lineTo(x - half(p1) * 0.93, y1 + ch * 0.004);
      out = half(p0) * (0.96 + t.jag[n + k] * 0.1);
      ctx.quadraticCurveTo(x - half(p1) * 1.02, y0 + (y1 - y0) * 0.75, x - out, y0);
    }
    ctx.closePath();
    ctx.fill();
  }

  /* ---------- 걷는 사람 (코트 차림, 서류가방, 노을 역광 실루엣) ---------- */
  function drawWalker(t, z) {
    var s = scaleAt(z);
    var h = 1.74 * s;
    var x = cx;
    var gy = groundY(z);
    var ph = t * Math.PI * 2 * 0.95;
    var bob = Math.abs(Math.sin(ph)) * 0.012 * h;
    var y0 = gy - bob;

    // 그림자 (해가 정면이라 뒤쪽=화면 아래로 길게)
    ctx.fillStyle = 'rgba(60,30,10,.28)';
    ctx.beginPath();
    ctx.moveTo(x - 0.09 * h, gy);
    ctx.lineTo(x + 0.09 * h, gy);
    ctx.lineTo(x + 0.2 * h, gy + 0.5 * h);
    ctx.lineTo(x - 0.2 * h, gy + 0.5 * h);
    ctx.closePath();
    ctx.fill();

    ctx.save();
    ctx.shadowColor = 'rgba(255,215,150,.9)';
    ctx.shadowBlur = Math.max(6, h * 0.06);
    var body = '#2b2119';
    ctx.fillStyle = body;
    ctx.strokeStyle = body;
    ctx.lineCap = 'round';

    // 다리
    ctx.lineWidth = Math.max(2, h * 0.065);
    for (var side = -1; side <= 1; side += 2) {
      var lift = Math.max(0, Math.sin(ph + (side > 0 ? Math.PI : 0)));
      var hipX = x + side * 0.05 * h, hipY = y0 - 0.47 * h;
      var footX = x + side * 0.065 * h, footY = y0 - lift * 0.09 * h;
      var kneeX = (hipX + footX) / 2 + side * 0.01 * h, kneeY = (hipY + footY) / 2 + lift * 0.02 * h;
      ctx.beginPath();
      ctx.moveTo(hipX, hipY);
      ctx.quadraticCurveTo(kneeX, kneeY, footX, footY);
      ctx.stroke();
      // 구두
      ctx.beginPath();
      ctx.ellipse(footX, footY - 0.005 * h, 0.035 * h, 0.018 * h, 0, 0, 6.283);
      ctx.fill();
    }

    // 코트(몸통)
    ctx.beginPath();
    ctx.moveTo(x - 0.125 * h, y0 - 0.8 * h);
    ctx.quadraticCurveTo(x, y0 - 0.84 * h, x + 0.125 * h, y0 - 0.8 * h);
    ctx.lineTo(x + 0.15 * h, y0 - 0.42 * h);
    ctx.quadraticCurveTo(x, y0 - 0.4 * h, x - 0.15 * h, y0 - 0.42 * h);
    ctx.closePath();
    ctx.fill();

    // 팔 + 서류가방
    ctx.lineWidth = Math.max(2, h * 0.052);
    for (side = -1; side <= 1; side += 2) {
      var swing = Math.sin(ph + (side > 0 ? 0 : Math.PI)) * 0.035 * h;
      var shX = x + side * 0.13 * h, shY = y0 - 0.77 * h;
      var hx = x + side * 0.165 * h, hY = y0 - 0.5 * h - swing;
      ctx.beginPath();
      ctx.moveTo(shX, shY);
      ctx.quadraticCurveTo(x + side * 0.165 * h, (shY + hY) / 2, hx, hY);
      ctx.stroke();
      if (side > 0) {
        ctx.fillStyle = '#3a2a1c';
        ctx.fillRect(hx - 0.02 * h, hY, 0.11 * h, 0.085 * h);
        ctx.fillStyle = body;
      }
    }

    // 머리
    ctx.beginPath();
    ctx.arc(x, y0 - 0.9 * h, 0.066 * h, 0, 6.283);
    ctx.fill();
    ctx.fillRect(x - 0.025 * h, y0 - 0.86 * h, 0.05 * h, 0.06 * h);
    ctx.restore();

    // 역광 테두리
    ctx.strokeStyle = 'rgba(255,214,150,.55)';
    ctx.lineWidth = Math.max(1, h * 0.006);
    ctx.beginPath();
    ctx.arc(x, y0 - 0.9 * h, 0.066 * h, Math.PI * 1.1, Math.PI * 1.9);
    ctx.moveTo(x - 0.125 * h, y0 - 0.8 * h);
    ctx.quadraticCurveTo(x, y0 - 0.84 * h, x + 0.125 * h, y0 - 0.8 * h);
    ctx.stroke();
  }
  function drawFlying(dt) {
    for (var i = 0; i < flying.length; i++) {
      var l = flying[i];
      l.sw += dt * 2;
      l.y += l.vy * dt;
      l.x += (l.vx + Math.sin(l.sw) * 0.02) * dt;
      l.rot += l.vr * dt;
      if (l.y > 1.05) flying[i] = l = newFlying(false);
      ctx.save();
      ctx.translate(l.x * W, l.y * H);
      ctx.rotate(l.rot);
      ctx.scale(1, Math.abs(Math.cos(l.sw)) * 0.7 + 0.3);
      ctx.fillStyle = rgb(l.c, 0.85);
      ctx.beginPath();
      ctx.ellipse(0, 0, l.s, l.s * 0.45, 0, 0, 6.283);
      ctx.fill();
      ctx.restore();
    }
  }

  function vignette() {
    var g = ctx.createRadialGradient(cx, hy, Math.min(W, H) * 0.3, cx, hy, Math.max(W, H) * 0.85);
    g.addColorStop(0, 'rgba(60,30,10,0)');
    g.addColorStop(1, 'rgba(60,30,10,.38)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }

  /* ---------- 루프 ---------- */
  var start = performance.now();
  var last = start;
  var exitAt = null;
  var walkerZ = 6.2;
  var textShown = false;
  var done = false;

  function beginExit() {
    if (exitAt !== null) return;
    exitAt = (performance.now() - start) / 1000;
    intro.classList.add('leaving');
  }

  function frame(now) {
    if (done) return;
    var t = (now - start) / 1000;
    var dt = Math.min(0.05, (now - last) / 1000);
    last = now;

    if (!textShown && t > 0.7) { textShown = true; intro.classList.add('show-text'); }
    if (exitAt === null && t > DURATION) beginExit();

    var e = exitAt === null ? 0 : clamp((t - exitAt) / EXIT, 0, 1);
    // 나갈 때: 카메라는 멈추고 사람은 빛 속으로 걸어간다
    var camSpeed = SPEED * (1 - ease(e));
    var d = camSpeed * dt;
    for (var i = 0; i < trees.length; i++) {
      trees[i].z -= d;
      if (trees[i].z < 0.5) {
        var nt = makeTree(trees[i].side, trees[i].z + LEN);
        trees[i] = nt;
      }
    }
    for (i = 0; i < groundLeaves.length; i++) {
      groundLeaves[i].z -= d;
      if (groundLeaves[i].z < 0.6) groundLeaves[i].z += 60;
    }
    if (exitAt !== null) walkerZ += SPEED * 1.6 * ease(e) * dt * 4;

    trees.sort(function (a, b) { return b.z - a.z; });

    ctx.clearRect(0, 0, W, H);
    drawSky(t);
    drawGround();
    drawTreeShadows();
    drawGroundLeaves();
    for (i = 0; i < trees.length; i++) if (trees[i].z > walkerZ) drawTree(trees[i]);
    drawWalker(t, walkerZ);
    for (i = 0; i < trees.length; i++) if (trees[i].z <= walkerZ) drawTree(trees[i]);
    drawFlying(dt);
    vignette();

    // 시작 페이드 인
    if (t < 0.9) {
      ctx.fillStyle = 'rgba(251,236,205,' + (1 - ease(t / 0.9)) + ')';
      ctx.fillRect(0, 0, W, H);
    }

    // 나갈 때: ① 소실점의 빛이 번져 화면을 감싸고 ② 그 빛이 걷히며 페이지가 열린다
    if (exitAt !== null) {
      var maxR = Math.hypot(Math.max(cx, W - cx), Math.max(hy, H - hy));
      var b = ease(clamp(e / 0.55, 0, 1));                 // 빛 번짐
      var br = 40 + b * maxR * 1.25;
      var bg = ctx.createRadialGradient(cx, hy, 0, cx, hy, br);
      bg.addColorStop(0, 'rgba(255,251,240,' + (0.5 + b * 0.5) + ')');
      bg.addColorStop(0.6, 'rgba(255,238,200,' + b + ')');
      bg.addColorStop(1, 'rgba(255,226,170,0)');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      var o = ease(clamp((e - 0.45) / 0.55, 0, 1));        // 열림
      var r = -240 + o * (maxR + 480);   // 0일 때는 구멍이 완전히 닫혀 있도록 음수에서 시작
      var m = 'radial-gradient(circle at 50% ' + (hy / H * 100).toFixed(2) + '%, transparent ' + r.toFixed(1) + 'px, #000 ' + (r + 220).toFixed(1) + 'px)';
      intro.style.webkitMaskImage = m;
      intro.style.maskImage = m;
      intro.style.opacity = String(1 - o * 0.6);
      canvas.style.transform = 'scale(' + (1 + ease(e) * 0.22) + ')';
      if (e >= 1) { done = true; finish(); return; }
    }

    requestAnimationFrame(frame);
  }

  // 건너뛰기
  var skip = intro.querySelector('.intro-skip');
  // 이미 나가는 중이면 무시 (진행 중에 EXIT 값을 바꾸면 화면이 튄다)
  function skipNow() { if (exitAt !== null) return; EXIT = 0.9; beginExit(); }
  if (skip) skip.addEventListener('click', function (ev) { ev.stopPropagation(); skipNow(); });
  intro.addEventListener('click', skipNow);
  keyHandler = function (ev) {
    if (ev.key === 'Escape' || ev.key === 'Enter' || ev.key === ' ') skipNow();
  };
  document.addEventListener('keydown', keyHandler);

  // 탭이 숨겨져 있으면 rAF가 멈추므로 바로 종료
  if (document.hidden) { finish(); return; }

  root.classList.add('intro-running');
  setInert(true);
  if (skip) skip.focus({ preventScroll: true });
  requestAnimationFrame(frame);
})();
