/* 법무사사무소 도견 — interactions */
(function () {
  'use strict';

  var doc = document.documentElement;
  doc.classList.add('js');

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var header = document.querySelector('.site-header');
  var body = document.body;

  /* ---------- 1. 숲 그리기 (결정적 난수 → 매번 같은 숲) ---------- */
  function seeded(seed) {
    return function () {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
  }

  var SVG_NS = 'http://www.w3.org/2000/svg';
  var rows = {
    far:  { seed: 7,  count: 64, base: 500, min: .55, max: .95, color: '#24402f', gap: null },
    mid:  { seed: 21, count: 40, base: 610, min: 1.0, max: 1.6, color: '#183026', gap: [690, 860] },
    near: { seed: 42, count: 22, base: 820, min: 2.2, max: 3.4, color: '#0c1912', gap: [560, 900] }
  };

  function pine(x, y, s, color, rnd) {
    // 메타세쿼이아 실루엣: 가늘고 긴 원뿔에 잎층이 살짝 들쭉날쭉
    var w = 13 * s, h = 92 * s, tiers = 7;
    var top = y - h, base = y - h * 0.06;
    var f = function (n) { return n.toFixed(1); };
    var ys = [top], ws = [0];
    for (var k = 1; k <= tiers; k++) {
      ys.push(top + (base - top) * k / tiers);
      ws.push(w * Math.pow(k / tiers, 0.75) * (0.92 + rnd() * 0.16));
    }
    var lift = (base - top) / tiers * 0.3;
    var d = ['M', f(x), f(top)];
    for (k = 1; k <= tiers; k++) {            // 오른쪽: 위 → 아래
      d.push('Q', f(x + ws[k] * 1.05), f(ys[k] - lift), f(x + ws[k]), f(ys[k]));
      if (k < tiers) d.push('L', f(x + ws[k] * 0.88), f(ys[k] + 1));
    }
    d.push('L', f(x - ws[tiers]), f(ys[tiers]));
    for (k = tiers; k >= 1; k--) {            // 왼쪽: 아래 → 위 (대칭)
      var px = k > 1 ? x - ws[k - 1] * 0.88 : x, py = k > 1 ? ys[k - 1] + 1 : top;
      d.push('Q', f(x - ws[k] * 1.05), f(ys[k] - lift), f(px), f(py));
      if (k > 1) d.push('L', f(x - ws[k - 1]), f(ys[k - 1]));
    }
    d.push('Z');
    d = d.join(' ');
    var g = document.createElementNS(SVG_NS, 'g');
    var trunk = document.createElementNS(SVG_NS, 'rect');
    trunk.setAttribute('x', f(x - 1.4 * s)); trunk.setAttribute('y', f(base - 4 * s));
    trunk.setAttribute('width', f(2.8 * s)); trunk.setAttribute('height', f(y - base + 6 * s));
    trunk.setAttribute('fill', color);
    var crown = document.createElementNS(SVG_NS, 'path');
    crown.setAttribute('d', d);
    crown.setAttribute('fill', color);
    g.appendChild(trunk); g.appendChild(crown);
    return g;
  }

  document.querySelectorAll('.hero-scene .trees').forEach(function (g) {
    var cfg = rows[g.getAttribute('data-row')];
    if (!cfg) return;
    var rnd = seeded(cfg.seed);
    var frag = document.createDocumentFragment();
    var step = 1500 / cfg.count;
    for (var i = 0; i < cfg.count; i++) {
      var x = -30 + i * step + (rnd() - .5) * step * .8;
      if (cfg.gap && x > cfg.gap[0] && x < cfg.gap[1]) continue;
      var s = cfg.min + rnd() * (cfg.max - cfg.min);
      var y = cfg.base + (rnd() - .5) * 18;
      frag.appendChild(pine(x, y, s, cfg.color, rnd));
    }
    // 바닥: 완만하게 굽이치는 언덕
    var d = 'M -60 ' + (cfg.base + 400) + ' L -60 ' + cfg.base;
    for (var gx = -60; gx < 1500; gx += 160) {
      var cy = cfg.base - 10 - rnd() * 16;
      d += ' Q ' + (gx + 80) + ' ' + cy.toFixed(1) + ' ' + (gx + 160) + ' ' + (cfg.base - 2 + rnd() * 6).toFixed(1);
    }
    d += ' L 1500 ' + (cfg.base + 400) + ' Z';
    var ground = document.createElementNS(SVG_NS, 'path');
    ground.setAttribute('d', d);
    ground.setAttribute('fill', cfg.color);
    frag.insertBefore(ground, frag.firstChild);
    g.appendChild(frag);
  });

  /* ---------- 2. 헤더 / 플로팅 버튼 ---------- */
  var ticking = false;
  var layers = document.querySelectorAll('.hero-scene .layer');
  var hero = document.querySelector('.hero');

  function onScroll() {
    var y = window.scrollY || window.pageYOffset;
    header.classList.toggle('scrolled', y > 40);
    body.classList.toggle('show-float', y > window.innerHeight * 0.6);

    if (!reduceMotion && hero && y < hero.offsetHeight) {
      layers.forEach(function (l) {
        var depth = parseFloat(l.getAttribute('data-depth')) || 0;
        l.style.transform = 'translateY(' + (y * depth * -0.6).toFixed(1) + 'px)';
      });
    }
    ticking = false;
  }
  window.addEventListener('scroll', function () {
    if (!ticking) { window.requestAnimationFrame(onScroll); ticking = true; }
  }, { passive: true });
  onScroll();

  /* ---------- 3. 모바일 메뉴 ---------- */
  var toggle = document.querySelector('.nav-toggle');
  var nav = document.getElementById('nav');

  function setMenu(open) {
    body.classList.toggle('nav-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? '메뉴 닫기' : '메뉴 열기');
    body.style.overflow = open ? 'hidden' : '';
    // 메뉴가 열린 동안 가려진 본문에 Tab 포커스가 가지 않게
    var mainEl = document.getElementById('main');
    var footEl = document.querySelector('.site-footer');
    if (mainEl) mainEl.inert = open;
    if (footEl) footEl.inert = open;
    // 메뉴가 숨김→표시로 바뀐 다음 프레임에 포커스를 줘야 실제로 이동한다
    if (open) setTimeout(function () { var first = nav.querySelector('a'); if (first) first.focus(); }, 60);
  }
  toggle.addEventListener('click', function () { setMenu(!body.classList.contains('nav-open')); });
  nav.querySelectorAll('a').forEach(function (a) { a.addEventListener('click', function () { setMenu(false); }); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && body.classList.contains('nav-open')) { setMenu(false); toggle.focus(); }
  });
  window.addEventListener('resize', function () { if (window.innerWidth > 1100) setMenu(false); });

  /* ---------- 4. 등장 애니메이션 ---------- */
  var reveals = document.querySelectorAll('.reveal');
  // 같은 부모 안의 형제끼리 순차 지연
  reveals.forEach(function (el) {
    var sibs = Array.prototype.filter.call(el.parentElement.children, function (c) { return c.classList.contains('reveal'); });
    var idx = sibs.indexOf(el);
    if (idx > 0) el.style.setProperty('--d', Math.min(idx * 0.1, 0.5) + 's');
  });

  if ('IntersectionObserver' in window && !reduceMotion) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
    reveals.forEach(function (el) { io.observe(el); });
  } else {
    reveals.forEach(function (el) { el.classList.add('in'); });
  }

  /* ---------- 5. 현재 섹션 메뉴 표시 ---------- */
  var navLinks = document.querySelectorAll('.nav ul a');
  var map = {};
  navLinks.forEach(function (a) { map[a.getAttribute('href').slice(1)] = a; });
  if ('IntersectionObserver' in window) {
    var spy = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        // 메뉴에 없는 섹션(히어로·약속·연락처 등)에 들어오면 강조를 지운다
        navLinks.forEach(function (l) { l.classList.remove('active'); l.removeAttribute('aria-current'); });
        var link = map[en.target.id];
        if (link) {
          link.classList.add('active');
          link.setAttribute('aria-current', 'true');
        }
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    document.querySelectorAll('main > section').forEach(function (s) { spy.observe(s); });
  }

  /* ---------- 6. 명함 뒤집기 ---------- */
  var card = document.querySelector('.biz-card');
  if (card) {
    card.addEventListener('click', function () {
      var flipped = card.classList.toggle('flipped');
      card.setAttribute('aria-pressed', String(flipped));
    });
    // 처음 화면에 들어오면 한 번 뒤집어 보여주기
    if ('IntersectionObserver' in window && !reduceMotion) {
      var once = new IntersectionObserver(function (entries) {
        if (entries[0].isIntersecting) {
          once.disconnect();
          setTimeout(function () {
            if (!card.dataset.touched) { card.classList.add('flipped'); card.setAttribute('aria-pressed', 'true'); }
          }, 900);
        }
      }, { threshold: 0.6 });
      once.observe(card);
      card.addEventListener('click', function () { card.dataset.touched = '1'; }, { once: true });
    }
  }
})();
