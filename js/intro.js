/* 법무사사무소 도견 — 인트로: 메타세쿼이아 길 (보는 사람의 시점으로 걷는다)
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
    // 로고가 아직 출발 전이면 마저 칠하고 날려 보낸다
    if (logo && logo.wrap && !flight) {
      if (!logo.painted) paint(logo.end);
      startFlight();
    }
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
  var SPEED = 2.0;         // 걷는 속도(m/s, 카메라)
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

  /* ---------- 로고: 붓으로 칠한 뒤 헤더 로고 자리로 날아가 찍힌다 ---------- */
  var SVG_NS = 'http://www.w3.org/2000/svg';
  var LOGO_VB = '30 145 2208 1978';
  // 붓이 지나가는 중심선(로고 좌표), 적힌 순서대로 칠한다. part = 칠할 획(#logo-dogyeon 의 data-part), w = 붓 폭
  var BRUSH = [
    { part: 'top', w: 240, d: 'M360,566 C560,575 820,585 1010,590' },
    { part: 'body', w: 270, d: 'M1045,862 L640,856 C430,852 375,880 382,1000 C388,1110 450,1138 580,1138 L790,1141 C900,1146 985,1168 1062,1210' },
    { part: 'road', w: 280, d: 'M1030,270 L520,268 C260,266 145,300 145,560 L145,1250 C148,1380 220,1418 360,1412 C560,1405 760,1420 900,1540 C1010,1640 1120,1800 1230,1960 C1260,1990 1320,1990 1400,1988 L1880,1988 C2060,1988 2112,1900 2112,1700 L2110,620 C2108,330 2060,272 1880,272 L1440,272 C1330,272 1300,320 1300,430 L1302,1420' },
    { part: 'road', w: 230, d: 'M2020,588 L1515,596' },
    { part: 'inner', w: 240, d: 'M1555,852 L1815,850 C1835,850 1836,870 1834,960 L1830,1740' },
    { part: 'base', w: 240, d: 'M150,1585 C450,1640 760,1720 900,1880 C950,1950 1000,2010 1030,2060 C990,2000 900,1995 800,1995 L380,1995 C200,1995 140,1920 140,1790 C140,1680 140,1620 150,1585' }
  ];
  var PAINT_AT = 0.95;     // 칠하기 시작(초)
  var PAINT_LEN = 2.1;     // 획 길이에 비례해 나눠 쓰는 시간(초)
  var STROKE_MIN = 0.15;   // 획마다 더하는 기본 시간(초)
  var LIFT = 0.08;         // 획 사이 붓을 드는 시간(초)
  var SOAK = 0.09;         // 붓이 닿을 때 먹이 번지며 짙어지는 시간(초)
  var RUSH = 0.35;         // 건너뛰기 때 남은 획을 마저 칠하는 시간(초)
  var HOLD = 0.55;         // 다 칠한 뒤 머무는 시간(초)
  var SLOGAN_FROM = 0.35;  // 슬로건 첫 글자가 써지기 시작하는 시각(칠하기 기준 초)
  var SLOGAN_LEN = 1.1;    // 첫 글자부터 마지막 글자가 시작될 때까지(초)
  var FLY = 1.3;           // 헤더까지 날아가는 시간(초)
  var STAMP = 0.42;        // 찍히는 시간(초)
  var HOVER = 0.18;        // 찍기 직전 들려 있는 크기(목표 대비 +18%)
  var PRESS = 0.9;         // 꾹 눌렸을 때 크기 비율

  function svgEl(name, attrs) {
    var el = document.createElementNS(SVG_NS, name);
    for (var k in attrs) el.setAttribute(k, attrs[k]);
    return el;
  }
  function easeOutBack(t) { var c = 1.6; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); }
  // 붓 속도: 천천히 출발 → 일정하게 → 천천히 멈춤
  function brushEase(x) {
    var a = 0.2, d = 0.28, v = 1 / (1 - a / 2 - d / 2);
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    if (x < a) return v * x * x / (2 * a);
    if (x > 1 - d) return 1 - v * (1 - x) * (1 - x) / (2 * d);
    return v * (a / 2 + x - a);
  }
  function parseRgb(s) {
    var m = /rgba?\(([^)]+)\)/.exec(s || '');
    if (!m) return [255, 250, 240];
    return m[1].split(',').slice(0, 3).map(parseFloat);
  }

  function buildLogo() {
    var box = intro.querySelector('.intro-logo');
    var sym = document.getElementById('logo-dogyeon');
    if (!box || !sym) return null;
    var svg = svgEl('svg', { viewBox: LOGO_VB, 'aria-hidden': 'true', focusable: 'false' });
    var defs = svgEl('defs', {});
    var soft = svgEl('filter', { id: 'brush-soft', filterUnits: 'userSpaceOnUse', x: -400, y: -400, width: 3100, height: 3100 });
    soft.appendChild(svgEl('feGaussianBlur', { stdDeviation: 12 }));
    defs.appendChild(soft);
    svg.appendChild(defs);

    var masks = {}, shapes = [];
    Array.prototype.forEach.call(sym.querySelectorAll('path[data-part]'), function (p) {
      var part = p.getAttribute('data-part');
      var m = svgEl('mask', { id: 'brush-' + part, maskUnits: 'userSpaceOnUse', x: -400, y: -400, width: 3100, height: 3100 });
      var g = svgEl('g', { filter: 'url(#brush-soft)' });
      m.appendChild(g);
      defs.appendChild(m);
      masks[part] = g;
      var s = svgEl('path', { d: p.getAttribute('d'), fill: 'currentColor', mask: 'url(#brush-' + part + ')' });
      svg.appendChild(s);
      shapes.push(s);
    });

    var strokes = [];
    BRUSH.forEach(function (b) {
      if (!masks[b.part]) return;
      var el = svgEl('path', {
        d: b.d, fill: 'none', stroke: '#fff', 'stroke-width': b.w,
        'stroke-linecap': 'round', 'stroke-linejoin': 'round', visibility: 'hidden'
      });
      masks[b.part].appendChild(el);
      strokes.push({ el: el });
    });
    if (!strokes.length) return null;
    // 다 칠한 뒤 위로 서서히 겹칠 원본 도형 (붓 가장자리의 미세한 흐림이 툭 바뀌지 않도록)
    var solid = svgEl('g', { opacity: 0 });
    shapes.forEach(function (s) { solid.appendChild(svgEl('path', { d: s.getAttribute('d'), fill: 'currentColor' })); });
    svg.appendChild(solid);
    box.appendChild(svg);

    // 획 길이에 비례해 시간을 나눈다
    var total = 0;
    strokes.forEach(function (s) { s.len = s.el.getTotalLength(); total += s.len; });
    var at = 0;
    strokes.forEach(function (s) {
      s.el.setAttribute('stroke-dasharray', s.len + ' ' + (s.len + 1000));
      s.el.setAttribute('stroke-dashoffset', s.len);
      s.start = at;
      s.dur = STROKE_MIN + PAINT_LEN * s.len / total;
      s.shown = false;
      at += s.dur + LIFT;
    });
    return { box: box, svg: svg, defs: defs, shapes: shapes, solid: solid, strokes: strokes, end: at - LIFT, pt: 0, rate: 1, painted: false, wrap: null };
  }

  function paint(pt) {
    logo.pt = pt;
    for (var i = 0; i < logo.strokes.length; i++) {
      var s = logo.strokes[i];
      var x = (pt - s.start) / s.dur;
      if (x <= 0) continue;
      if (!s.shown) { s.shown = true; s.el.setAttribute('visibility', 'visible'); }
      if (s.done) continue;
      s.el.setAttribute('stroke-dashoffset', (s.len * (1 - brushEase(x))).toFixed(2));
      s.el.setAttribute('stroke-opacity', clamp((pt - s.start) / SOAK, 0, 1).toFixed(3));
      if (x >= 1) s.done = true;
    }
    for (var k = 0; k < logo.chars.length; k++) {
      var c = logo.chars[k];
      if (!c.on && pt >= c.at) { c.on = true; c.el.classList.add('on'); }
    }
    if (pt >= logo.end) {
      // 다 칠해지면 원본 도형을 서서히 겹친 뒤, 붓 마스크는 지운다
      logo.painted = true;
      logo.solid.style.transition = 'opacity .3s ease-out';
      logo.solid.getBoundingClientRect();
      logo.solid.style.opacity = '1';
      setTimeout(function () {
        logo.shapes.forEach(function (s) { if (s.parentNode) s.parentNode.removeChild(s); });
        if (logo.defs.parentNode) logo.defs.parentNode.removeChild(logo.defs);
      }, 500);
      intro.classList.add('painted');
    }
  }

  var headerMark = document.querySelector('.site-header .brand-mark');
  var flight = null;

  // 나가기 시작하면 로고를 인트로 밖(고정 레이어)으로 옮긴다: 인트로가 걷혀도 로고는 남는다
  function detachLogo() {
    if (!logo || logo.wrap) return;
    var r = logo.svg.getBoundingClientRect();
    var cs = getComputedStyle(logo.svg);
    var wrap = document.createElement('div');
    wrap.className = 'logo-flight';
    wrap.setAttribute('aria-hidden', 'true');
    wrap.style.width = r.width + 'px';
    wrap.style.height = r.height + 'px';
    wrap.style.transform = 'translate(' + r.left + 'px,' + r.top + 'px)';
    wrap.style.filter = cs.filter;
    logo.svg.style.color = cs.color;
    logo.svg.style.filter = 'none';
    wrap.appendChild(logo.svg);
    document.body.appendChild(wrap);
    logo.wrap = wrap;
    logo.from = { x: r.left, y: r.top, w: r.width, h: r.height };
    logo.ink = parseRgb(cs.color);
  }

  function startFlight() {
    if (flight || !logo || !logo.wrap) return;
    flight = { t0: performance.now(), ringed: false };
    requestAnimationFrame(flyFrame);
  }

  function endFlight() {
    if (logo && logo.wrap && logo.wrap.parentNode) logo.wrap.parentNode.removeChild(logo.wrap);
    root.classList.remove('logo-docking');
  }

  function ring(tr) {
    var size = Math.max(tr.width, tr.height) * 1.3;
    var d = document.createElement('div');
    d.className = 'logo-ring';
    d.setAttribute('aria-hidden', 'true');
    d.style.width = d.style.height = size + 'px';
    d.style.left = (tr.left + tr.width / 2 - size / 2) + 'px';
    d.style.top = (tr.top + tr.height / 2 - size / 2) + 'px';
    document.body.appendChild(d);
    var rm = function () { if (d.parentNode) d.parentNode.removeChild(d); };
    d.addEventListener('animationend', rm);
    setTimeout(rm, 1500);
  }

  function flyFrame(now) {
    // 12초 안전장치가 먼저 정리했으면 그대로 멈춘다
    if (!root.classList.contains('logo-docking') || !logo.wrap.parentNode) { endFlight(); return; }
    var tr = headerMark ? headerMark.getBoundingClientRect() : null;
    if (!tr || !tr.width) { endFlight(); return; }

    var f0 = logo.from;
    var tau = (now - flight.t0) / 1000;
    var u = ease(clamp(tau / FLY, 0, 1));                 // 위치
    var su = ease(clamp(tau / (FLY * 0.85), 0, 1));       // 크기는 조금 먼저 줄어든다
    var k = tr.width / f0.w;

    // 올라갔다가 왼쪽으로 미끄러져 들어가는 곡선 (2차 베지어)
    var sx = f0.x + f0.w / 2, sy = f0.y + f0.h / 2;
    var tx = tr.left + tr.width / 2, ty = tr.top + tr.height / 2;
    var qx = sx - (sx - tx) * 0.15, qy = ty;
    var cx_ = (1 - u) * (1 - u) * sx + 2 * (1 - u) * u * qx + u * u * tx;
    var cy_ = (1 - u) * (1 - u) * sy + 2 * (1 - u) * u * qy + u * u * ty;

    // 들림(lift): 날면서 살짝 커졌다가, 찍을 때 꾹 눌렸다 제자리
    var lift, depth;
    var sig = (tau - FLY) / STAMP;
    if (sig < 0) {
      lift = 1 + HOVER * Math.sin(Math.PI / 2 * clamp(tau / (FLY * 0.45), 0, 1));
      depth = (lift - 1) / HOVER;
    } else if (sig < 0.38) {
      var pr = sig / 0.38;
      lift = 1 + HOVER + (PRESS - 1 - HOVER) * pr * pr;
      depth = 1 - pr;
    } else {
      lift = PRESS + (1 - PRESS) * easeOutBack(clamp((sig - 0.38) / 0.62, 0, 1));
      depth = 0;
      if (!flight.ringed) { flight.ringed = true; ring(tr); }
    }
    var scale = Math.exp(Math.log(k) * su) * lift;

    // 색: 인트로 로고색 → 헤더 글자색
    var c = mix(logo.ink, parseRgb(getComputedStyle(headerMark).color), clamp((u - 0.35) / 0.55, 0, 1));
    logo.svg.style.color = rgb(c);

    // 그림자: 밝은 빛 속에서도 보이도록 인트로의 번짐을 착지 직전까지 유지하고, 들렸을 때만 살짝 그림자를 더한다
    // (filter 는 scale 전에 적용되므로 화면 px 로 맞추려면 scale 로 나눈다)
    var glow = 0.5 * (1 - clamp((u - 0.75) / 0.25, 0, 1));
    var lifted = depth * clamp((u - 0.6) / 0.4, 0, 1);
    var sh = 'drop-shadow(0 2px 18px rgba(120,60,20,' + glow.toFixed(3) + '))'
      + ' drop-shadow(0 ' + (4 * lifted / scale).toFixed(2) + 'px ' + (6 * lifted / scale).toFixed(2) + 'px rgba(0,0,0,' + (0.25 * lifted).toFixed(3) + '))';
    logo.wrap.style.filter = sh;
    logo.wrap.style.transform = 'translate(' + (cx_ - f0.w / 2).toFixed(2) + 'px,' + (cy_ - f0.h / 2).toFixed(2) + 'px) scale(' + scale.toFixed(5) + ')';

    if (sig >= 1) { endFlight(); return; }
    requestAnimationFrame(flyFrame);
  }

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
  for (i = 0; i < 14; i++) flying.push(newFlying(true));
  function newFlying(init) {
    return {
      x: rnd() * 1.2 - 0.1, y: init ? rnd() : -0.05 - rnd() * 0.2,
      vy: 0.025 + rnd() * 0.035, vx: -0.015 + rnd() * 0.02,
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
  var textShown = false;
  var done = false;

  var logo = buildLogo();
  if (logo) { DURATION = PAINT_AT + logo.end + HOLD; logo.chars = splitSlogan(logo.end); }

  // 슬로건을 한 글자씩 나눠, 붓칠과 함께 차례로 써지도록 시각(칠하기 기준 초)을 정한다
  function splitSlogan(end) {
    var el = intro.querySelector('.intro-slogan');
    if (!el) return [];
    var text = el.textContent, chars = [];
    el.setAttribute('aria-label', text);
    el.textContent = '';
    for (var i = 0; i < text.length; i++) {
      if (text[i] === ' ') { el.appendChild(document.createTextNode(' ')); continue; }
      var c = document.createElement('span');
      c.className = 'ch';
      c.setAttribute('aria-hidden', 'true');
      c.textContent = text[i];
      el.appendChild(c);
      chars.push({ el: c, at: 0 });
    }
    var t0 = SLOGAN_FROM, t1 = Math.min(t0 + SLOGAN_LEN, Math.max(t0, end - 0.2));
    chars.forEach(function (c, k) { c.at = chars.length > 1 ? t0 + (t1 - t0) * k / (chars.length - 1) : t0; });
    el.classList.add('typing');
    return chars;
  }

  function beginExit() {
    if (exitAt !== null) return;
    exitAt = (performance.now() - start) / 1000;
    // 칠하는 중에 건너뛰면 남은 획을 빠르게 마저 칠한다
    if (logo && !logo.painted) logo.rate = Math.max(1, (logo.end - logo.pt) / RUSH);
    detachLogo();
    intro.classList.add('leaving');
  }

  function frame(now) {
    if (done) return;
    var t = (now - start) / 1000;
    var dt = Math.min(0.05, (now - last) / 1000);
    last = now;

    if (!textShown && t > 0.7) { textShown = true; intro.classList.add('show-text', logo ? 'show-text' : 'painted'); }
    if (logo && !logo.painted && (t > PAINT_AT || logo.rate > 1)) paint(logo.rate === 1 ? t - PAINT_AT : logo.pt + dt * logo.rate);
    if (exitAt === null && t > DURATION) beginExit();
    if (logo && logo.painted && exitAt !== null && t - exitAt >= 0.12) startFlight();

    var e = exitAt === null ? 0 : clamp((t - exitAt) / EXIT, 0, 1);
    // 나갈 때: 걸음이 멈추고 빛이 번진다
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

    trees.sort(function (a, b) { return b.z - a.z; });

    ctx.clearRect(0, 0, W, H);
    drawSky(t);
    drawGround();
    drawTreeShadows();
    drawGroundLeaves();
    for (i = 0; i < trees.length; i++) drawTree(trees[i]);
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
  if (logo && headerMark) root.classList.add('logo-docking');
  setInert(true);
  if (skip) skip.focus({ preventScroll: true });
  requestAnimationFrame(frame);
})();
