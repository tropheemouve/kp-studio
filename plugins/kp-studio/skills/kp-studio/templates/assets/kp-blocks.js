/* kp-studio · живые блоки коммерческого предложения · by Mindhalla · MIT
 *
 * Подключается в конце <body> после kp.js. Без зависимостей.
 * Каждый блок — элемент с data-kb="…" и JSON-настройками во вложенном
 * <script type="application/json">. Цвета берутся из CSS-переменных страницы.
 *
 *   data-kb="wall"       первый экран: фасад из панелей и «рентгеновская» линза
 *   data-kb="funnel"     путь заявки: частицы проходят этапы, часть отсеивается
 *   data-kb="questions"  список вопросов и панель с ответом
 *   data-kb="sitemap"    посетители сайта и разделы, которые им нужны
 *   data-kb="gantt"      график с вкладками-причинами, подсвечивающими полосы
 *   data-kb="waffle"     100 клеток: доли
 *   data-kb="diverge"    рост и падение от общей оси
 *   data-kb="compare"    два вертикальных столбца с числами
 *   data-kb="dots"       точки: «30–50 компаний»
 *   data-kb="countdown"  дней до даты
 *   data-kb="mstrip"     полоска месяцев в карточке направления
 *   — пресет «Разработка» —
 *   data-kb="blueprint"  первый экран: сайт в перспективе, под линзой — каркас
 *   data-kb="scope"      приоритеты: первая версия, желательно, потом
 *   data-kb="gauges"     целевые показатели кольцами
 *   data-kb="flow"       было — стало: шаги процесса
 *   data-kb="arch"       архитектура: слои и потоки данных
 *
 * Анимации появления: data-m="up|line|x|y|pop|fade|count" на элементе,
 * data-mg="шаг, мс" на родителе — элементы появляются по очереди.
 * Счётчик: data-m="count" data-to="1.4" data-dec="1" data-pre="+" data-suf="%".
 * Линза над карточкой: data-xr="170" (радиус), внутри .xr-layer и .xr-ring.
 * Раскрытие внутри карточки: [data-tg] с кнопкой [data-tg-btn].
 * Свой блок страницы: KPBlocks.add('имя', function (el, kb) { … }) в assets/hero.js — см. references/hero.md.
 * Снимки: ?og=1 (превью) и ?open=all (вся страница с раскрытыми разделами) рисуются без анимаций.
 */
(function () {
  'use strict';
  var d = document, W = window;
  // снимок для превью (?og=1) рисуется без анимаций, как при «уменьшить движение»
  var reduce = (W.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) || /[?&](og=1|open=all)/.test(location.search);
  var hasIO = 'IntersectionObserver' in W;
  var E = 'cubic-bezier(.16,1,.3,1)';
  var $$ = function (sel, root) { return [].slice.call((root || d).querySelectorAll(sel)); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var css = function (n, fb) { var v = getComputedStyle(d.documentElement).getPropertyValue(n).trim(); return v || fb; };
  var col = function (c) { // ключевые слова → переменные палитры
    var map = { accent: 'var(--accent)', 'accent-d': 'var(--accent-d)', 'accent-dd': 'var(--accent-dd)', light: 'var(--accent-ll)', mint: 'var(--accent-ll)', glow: 'var(--glow)', ink: 'var(--ink)', dark: 'var(--dark)', soft: 'var(--soft2)', line: 'var(--line)' };
    return map[c] || safeCss(c) || 'var(--accent)';
  };
  // значение для style из данных страницы: только символы, из которых состоят цвета
  function safeCss(v) { return String(v == null ? '' : v).replace(/[^#\w(),.%\s-]/g, ''); }
  var EN = /^en/i.test(d.documentElement.lang || '');
  function cfg(el) {
    var s = el.querySelector('script[type="application/json"]');
    if (!s) return {};
    try { return JSON.parse(s.textContent); } catch (e) { console.error('kp-blocks: неверный JSON в', el, e); return {}; }
  }
  function anim(el, kf, dur, delay) {
    var fin = function () { Object.keys(kf).forEach(function (k) { el.style[k] = String(kf[k][kf[k].length - 1]); }); };
    if (!el.animate) { fin(); return; }
    try {
      var a = el.animate(kf, { duration: dur * 1000, delay: (delay || 0) * 1000, easing: E, fill: 'both' });
      a.onfinish = function () { fin(); try { a.cancel(); } catch (e) {} };
    } catch (e) { fin(); }
  }
  var plural = function (n, f) { n = Math.abs(n) % 100; var m = n % 10; return n > 10 && n < 20 ? f[2] : m > 1 && m < 5 ? f[1] : m === 1 ? f[0] : f[2]; };

  /* ── 1. Появление ─────────────────────────────────────────────────── */
  var HIDE = { up: ['0', 'translateY(32px)'], line: [null, 'translateY(105%)'], x: [null, 'scaleX(0)'], y: [null, 'scaleY(0)'], pop: ['0', 'scale(.4)'], fade: ['0', null] };
  var KF = { up: { opacity: [0, 1], transform: ['translateY(32px)', 'translateY(0px)'] }, line: { transform: ['translateY(105%)', 'translateY(0%)'] }, x: { transform: ['scaleX(0)', 'scaleX(1)'] }, y: { transform: ['scaleY(0)', 'scaleY(1)'] }, pop: { opacity: [0, 1], transform: ['scale(.4)', 'scale(1)'] }, fade: { opacity: [0, 1] } };
  var DUR = { up: 0.9, line: 1.1, x: 1.2, y: 1.1, pop: 0.6, fade: 0.8 };
  var hidden = [], ioAlive = false, ioDead = false, rvIO = null, groups = new Map();
  function hideEl(el) {
    var k = el.dataset.m;
    if (k === 'count') { el._fin = el.textContent; el.textContent = (el.dataset.pre || '') + (0).toFixed(+(el.dataset.dec || 0)).replace('.', EN ? '.' : ',') + (el.dataset.suf || ''); hidden.push(el); return; }
    var h = HIDE[k]; if (!h) return;
    if (h[0] != null) el.style.opacity = h[0];
    if (h[1]) el.style.transform = h[1];
    hidden.push(el);
  }
  function count(el, delay) {
    var to = parseFloat(el.dataset.to || '0'), dec = +(el.dataset.dec || 0), pre = el.dataset.pre || '', suf = el.dataset.suf || '', fin = el._fin || el.textContent;
    setTimeout(function () {
      var t0 = performance.now();
      var st = function (now) { if (el._done) { el.textContent = fin; return; } var k = Math.min(1, (now - t0) / 1500); el.textContent = pre + (to * (1 - Math.pow(1 - k, 4))).toFixed(dec).replace('.', EN ? '.' : ',') + suf; if (k < 1) requestAnimationFrame(st); else el.textContent = fin; };
      if (d.hidden || el._done) el.textContent = fin; else requestAnimationFrame(st);
    }, (delay || 0) * 1000);
  }
  function showEl(el, delay) {
    var i = hidden.indexOf(el); if (i < 0) return; hidden.splice(i, 1);
    var k = el.dataset.m;
    if (k === 'count') return count(el, delay);
    if (KF[k]) anim(el, KF[k], DUR[k], delay);
  }
  function revealIn(scope, skipVisible) {
    if (!rvIO || ioDead) return;
    var vh = innerHeight || 800, local = new Map();
    $$('[data-m]', scope).forEach(function (el) {
      var body = el.closest('.fold-body');
      if (body && !body.classList.contains('open') && !body._rv) return; // свёрнутое появится при раскрытии
      if (el._rvSeen) return; el._rvSeen = true;
      var g = (el.parentElement && el.parentElement.closest('[data-mg]')) || (el.dataset.m === 'line' && el.parentElement) || el;
      if (!local.has(g)) local.set(g, []); local.get(g).push(el);
    });
    local.forEach(function (list, g) {
      if (skipVisible && g.getBoundingClientRect().top < vh * 0.88) return;
      list.forEach(hideEl);
      groups.set(g, (groups.get(g) || []).concat(list));
      rvIO.observe(g);
    });
  }
  if (hasIO && !reduce) {
    rvIO = new IntersectionObserver(function (es) {
      ioAlive = true;
      es.forEach(function (en) {
        if (!en.isIntersecting) return; rvIO.unobserve(en.target);
        var list = groups.get(en.target) || [], step = +(en.target.dataset.mg || 0);
        groups.delete(en.target);
        list.forEach(function (el, i) { showEl(el, (+(el.dataset.d || 0) + i * step) / 1000); });
      });
    }, { rootMargin: '0px 0px -10% 0px' });
    revealIn(d.body, true);
    d.addEventListener('kp:open', function (e) {
      var b = e.target.querySelector('.fold-body'); if (b) b._rv = true;
      revealIn(e.target, false);
    });
    // страховка: наблюдатель не ответил (фоновая вкладка, скриншот) — показываем всё
    setTimeout(function () { if (!ioAlive) { ioDead = true; hidden.slice().forEach(function (el) { showEl(el, 0); }); } }, 4000);
  }

  // печать: всё, что ждало прокрутки, показываем сразу; блоки добавляют свои действия в printHooks
  var printHooks = [];
  W.addEventListener('beforeprint', function () {
    hidden.splice(0).forEach(function (el) { if (el.dataset.m !== 'count') { el.style.opacity = ''; el.style.transform = ''; } });
    $$('[data-m="count"]').forEach(function (el) { el._done = true; if (el._fin != null) el.textContent = el._fin; });
    printHooks.forEach(function (f) { try { f(); } catch (e) {} });
  });

  /* ── 2. Первый экран: строки заголовка, прогресс чтения ─────────── */
  (function () {
    var lines = $$('[data-hero="line"]'), fades = $$('[data-hero="fade"]');
    if (reduce || !lines.length) return;
    lines.forEach(function (el) { el.style.transform = 'translateY(105%)'; });
    fades.forEach(function (el) { el.style.opacity = '0'; el.style.transform = 'translateY(16px)'; });
    setTimeout(function () {
      lines.forEach(function (el, i) { anim(el, { transform: ['translateY(105%)', 'translateY(0%)'] }, 1.25, 0.1 + i * 0.12); });
      fades.forEach(function (el, i) { anim(el, { opacity: [0, 1], transform: ['translateY(16px)', 'translateY(0px)'] }, 1, 0.45 + i * 0.1); });
    }, 120);
  })();
  var bar = d.querySelector('.progress i'), heroEl = d.querySelector('.hero'), heroP = 0;
  (function () {
    var raf = 0;
    var on = function () {
      if (raf) return;
      raf = requestAnimationFrame(function () {
        raf = 0;
        var h = d.documentElement, max = Math.max(1, h.scrollHeight - innerHeight);
        if (bar) bar.style.transform = 'scaleX(' + Math.min(1, scrollY / max).toFixed(4) + ')';
        if (heroEl) { var r = heroEl.getBoundingClientRect(); heroP = Math.min(1, Math.max(0, -r.top / r.height)); heroEl.style.setProperty('--p', heroP.toFixed(3)); }
      });
    };
    addEventListener('scroll', on, { passive: true }); addEventListener('resize', on); on();
  })();

  /* ── 3. Линза над карточками: под ней данные ────────────────────── */
  (function () {
    if (!d.querySelector('[data-xr]')) return;
    var act = new Map(), raf = 0, cur = null;
    var loop = function () {
      raf = 0; var any = false;
      act.forEach(function (s, el) {
        s.x += (s.tx - s.x) * 0.16; s.y += (s.ty - s.y) * 0.16; s.r += (s.tr - s.r) * 0.12;
        var moving = Math.abs(s.tr - s.r) > 0.4 || Math.abs(s.tx - s.x) > 0.4 || Math.abs(s.ty - s.y) > 0.4;
        if (!moving && s.tr === 0) { el.style.setProperty('--r', '0px'); act.delete(el); return; }
        el.style.setProperty('--x', s.x.toFixed(1) + 'px'); el.style.setProperty('--y', s.y.toFixed(1) + 'px'); el.style.setProperty('--r', Math.max(0, s.r).toFixed(1) + 'px');
        if (moving) any = true;
      });
      if (any) raf = requestAnimationFrame(loop);
    };
    var kick = function () { if (!raf) raf = requestAnimationFrame(loop); };
    var st = function (el, e) { var r = el.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, s = act.get(el); if (!s) { s = { x: x, y: y, r: 0, tx: x, ty: y, tr: 0 }; act.set(el, s); } s.tx = x; s.ty = y; return s; };
    var close = function (el) { var s = el && act.get(el); if (s) s.tr = 0; };
    d.addEventListener('pointermove', function (e) {
      if (e.pointerType === 'touch') return;
      var el = e.target.closest ? e.target.closest('[data-xr]') : null;
      if (cur && cur !== el) close(cur); cur = el;
      if (el) st(el, e).tr = reduce ? 2000 : +(el.dataset.xr || 160);
      kick();
    }, { passive: true });
    d.addEventListener('pointerdown', function (e) {
      if (e.pointerType !== 'touch') return;
      var el = e.target.closest ? e.target.closest('[data-xr]') : null;
      if (!el || e.target.closest('a')) return;
      var s = st(el, e); s.tr = s.tr > 0 ? 0 : 1400; kick();
    }, { passive: true });
    d.addEventListener('mouseout', function (e) { if (!e.relatedTarget && cur) { close(cur); cur = null; kick(); } });
  })();

  /* ── 4. Раскрытие внутри карточек ───────────────────────────────── */
  $$('[data-tg-btn]').forEach(function (b) {
    var box = b.closest('[data-tg]'); if (!box) return;
    var l = b.querySelector('[data-l]');
    var set = function (o) { box.classList.toggle('open', o); b.setAttribute('aria-expanded', String(o)); if (l) l.textContent = o ? (b.dataset.close || (EN ? 'Collapse' : 'Свернуть')) : (b.dataset.open || l.textContent); };
    if (l && !b.dataset.open) b.dataset.open = l.textContent;
    set(box.classList.contains('open'));
    b.addEventListener('click', function () { set(!box.classList.contains('open')); });
  });

  /* ── 5. Блоки по data-kb ────────────────────────────────────────── */
  var B = {};

  // полоска месяцев: data-labels="Ноя Дек …" data-on="0-1" или "0,2,3"
  B.mstrip = function (el) {
    var labels = (el.dataset.labels || '').split(/\s+/).filter(Boolean), on = {};
    (el.dataset.on || '').split(',').forEach(function (p) { var m = p.split('-'); var a = +m[0], b = m.length > 1 ? +m[1] : a; for (var i = a; i <= b; i++) on[i] = 1; });
    el.style.setProperty('--n', labels.length);
    el.innerHTML = '<div class="mstrip">' + labels.map(function (_, i) { return '<i' + (on[i] ? ' class="on"' : '') + '></i>'; }).join('') + '</div><div class="mstrip-l">' + labels.map(function (t) { return '<span>' + esc(t) + '</span>'; }).join('') + '</div>';
  };

  // дней до даты: data-date="2026-12-20"
  B.countdown = function (el) {
    var dt = new Date(el.dataset.date + 'T00:00:00'), now = new Date();
    var days = Math.ceil((dt - new Date(now.getFullYear(), now.getMonth(), now.getDate())) / 864e5);
    if (isNaN(days)) return;
    if (days < 0) { el.innerHTML = '<b>' + esc(el.dataset.done || '✓') + '</b>'; return; }
    el.innerHTML = '<b>' + days + '</b><span>' + esc(plural(days, (el.dataset.word || (EN ? 'day|days|days' : 'день|дня|дней')).split('|'))) + (el.dataset.suffix ? ' ' + esc(el.dataset.suffix) : '') + '</span>';
  };

  // 100 клеток: {"parts":[{"n":27,"label":"…","color":"accent"}], "rest":{"label":"Остальное","color":"soft"}}
  B.waffle = function (el) {
    var c = cfg(el), parts = c.parts || [], cells = [], legend = '';
    parts.forEach(function (p) { for (var i = 0; i < p.n && cells.length < 100; i++) cells.push(col(p.color)); legend += '<span><i style="background:' + col(p.color) + '"></i>' + esc(p.label) + '</span>'; });
    var rest = c.rest || { label: EN ? 'Other' : 'Остальное', color: 'soft' };
    while (cells.length < 100) cells.push(col(rest.color));
    if (rest.label) legend += '<span><i style="background:' + col(rest.color) + '"></i>' + esc(rest.label) + '</span>';
    el.innerHTML = '<div class="waffle" data-mg="6">' + cells.map(function (bg) { return '<i data-m="pop" style="background:' + bg + '"></i>'; }).join('') + '</div><div class="legend" style="margin-top:20px">' + legend + '</div>';
  };

  // точки: {"total":50,"on":30,"label":"30–50 целевых компаний"}
  B.dots = function (el) {
    var c = cfg(el), n = Math.min(400, Math.max(1, +c.total || 50)), on = +c.on || 0, h = '';
    for (var i = 0; i < n; i++) h += '<i data-m="pop" style="' + (i < on ? 'background:var(--accent)' : 'box-shadow:inset 0 0 0 1.5px var(--accent)') + '"></i>';
    el.innerHTML = '<div class="dotgrid" data-mg="14">' + h + '</div>' + (c.label ? '<div style="margin-top:12px;font-size:16px;font-weight:500">' + esc(c.label) + '</div>' : '');
  };

  // рост и падение: {"max":30,"rows":[{"label":"Всё жильё","v":-14,"text":"−14%","color":"ink"},{"label":"ИЖС","v":-30,"style":"hatch","note":"основное<br>снижение","bold":true}]}
  B.diverge = function (el) {
    var c = cfg(el), rows = c.rows || [], max = c.max || Math.max.apply(null, rows.map(function (r) { return Math.abs(r.v); }).concat([1]));
    el.innerHTML = '<div class="diverge" data-mg="160">' + rows.map(function (r) {
      var w = (Math.abs(r.v) / max * 50).toFixed(2) + '%', neg = r.v < 0, bg;
      if (r.style === 'hatch') bg = 'background:repeating-linear-gradient(135deg,rgba(15,20,18,.34) 0 2px,transparent 2px 9px);-webkit-mask-image:linear-gradient(to ' + (neg ? 'left' : 'right') + ',#000 35%,transparent);mask-image:linear-gradient(to ' + (neg ? 'left' : 'right') + ',#000 35%,transparent)';
      else bg = 'background:' + col(r.color || (neg ? 'ink' : 'accent'));
      var bar = '<div class="db" data-m="x" style="' + (neg ? 'right:50%;border-radius:12px 0 0 12px;transform-origin:100% 50%' : 'left:50%;border-radius:0 12px 12px 0;transform-origin:0 50%') + ';width:' + w + ';' + bg + '"></div>';
      var val = r.note ? '<span class="dv s" style="' + (neg ? 'left' : 'right') + ':calc(50% + 14px)">' + esc(r.note).replace(/\n|&lt;br\s*\/?&gt;/g, '<br>') + '</span>'
        : '<span class="dv" style="' + (neg ? 'left' : 'right') + ':calc(50% + 14px);' + (neg ? '' : 'color:var(--accent)') + '">' + esc(r.text) + '</span>';
      return '<div><span class="dl' + (r.bold ? ' b' : '') + '">' + esc(r.label) + '</span><div class="dt"><span class="axis"></span>' + bar + val + '</div></div>';
    }).join('') + '</div>';
  };

  // два столбца: {"items":[{"v":10,"pre":"+","suf":"%","text":"…"},{"v":-5,"pre":"−","suf":"%","text":"…"}]}
  B.compare = function (el) {
    var c = cfg(el), it = c.items || [], max = Math.max.apply(null, it.map(function (x) { return Math.abs(x.v); }).concat([1]));
    el.innerHTML = '<div class="vcompare" data-mg="200">' + it.map(function (x) {
      var up = x.v >= 0, h = Math.round(Math.abs(x.v) / max * (up ? 120 : 60));
      return '<div><div class="vt"><span class="base"></span><div class="vb ' + (up ? 'up' : 'down') + '" data-m="y" style="height:' + h + 'px"></div></div>' +
        '<b class="' + (up ? 'acc' : '') + '" data-m="count" data-to="' + Math.abs(x.v) + '" data-pre="' + esc(x.pre || '') + '" data-suf="' + esc(x.suf || '') + '">' + esc((x.pre || '') + Math.abs(x.v) + (x.suf || '')) + '</b>' +
        '<span>' + esc(x.text) + '</span></div>';
    }).join('') + '</div>';
  };

  // вопросы: {"meta":"12–15 интервью","items":[{"t":"Кто покупает","lead":"…","chips":["…"],"key":[0]}]}
  B.questions = function (el) {
    var c = cfg(el), it = c.items || [], cur = 0;
    el.innerHTML = '<div class="q-wrap"><div class="q-list" role="tablist">' + it.map(function (q, i) {
      return '<button type="button" role="tab" aria-selected="' + (i === 0) + '"><span class="qn">' + String(i + 1).padStart(2, '0') + '</span><span class="qt">' + esc(q.t) + '</span><span class="qa">→</span></button>';
    }).join('') + '</div><div class="q-panel"><div></div></div></div>';
    var btns = $$('.q-list button', el), panel = el.querySelector('.q-panel>div');
    var draw = function (i, animate) {
      var q = it[i]; cur = i;
      btns.forEach(function (b, j) { b.setAttribute('aria-selected', String(j === i)); });
      panel.innerHTML = '<div class="qc"><span>' + String(i + 1).padStart(2, '0') + ' · ' + esc(q.t) + '</span><span>' + esc(q.meta || c.meta || '') + '</span></div>' +
        '<div><div class="ql">' + esc(q.lead) + '</div><div class="pills">' + (q.chips || []).map(function (t, j) { return '<span class="pill' + ((q.key || []).indexOf(j) >= 0 ? ' key' : '') + '">' + esc(t) + '</span>'; }).join('') + '</div></div>';
      if (animate && !reduce) anim(panel, { opacity: [0, 1], transform: ['translateY(14px)', 'translateY(0px)'] }, 0.55, 0);
    };
    btns.forEach(function (b, i) { var go = function () { if (i !== cur) draw(i, true); }; b.addEventListener('click', go); b.addEventListener('mouseenter', go); });
    if (it.length) draw(0, false);
  };

  // посетители и разделы сайта:
  // {"url":"site.ru","badge":"Хостинг в РФ · HTTPS","brand":"Бренд","blocks":[{"k":"obj","t":"Объекты","sub":"…","area":"1 / 1 / 3 / 3"}],
  //  "audiences":[{"n":"Проектировщик","need":"Ищет узлы","hl":["prod","nodes"]}]}
  B.sitemap = function (el) {
    var c = cfg(el), au = c.audiences || [], bl = c.blocks || [], cur = 0, user = false, vis = false;
    el.innerHTML = '<div class="aud-wrap"><div class="aud-tabs" role="tablist">' + au.map(function (a, i) {
      return '<button type="button" role="tab" aria-selected="' + (i === 0) + '"><b>' + esc(a.n) + '</b><span>' + esc(a.need) + '</span><i></i></button>';
    }).join('') + '</div><div class="browser"><div><div class="bbar"><span class="dots3"><i></i><i></i><i></i></span><span class="url">' + esc(c.url || '') + '</span>' + (c.badge ? '<span class="bb">' + esc(c.badge) + '</span>' : '') + '</div>' +
      '<div class="bbody"><div class="bhead"><span>' + esc(c.brand || '') + '</span><span><i></i><i></i><i></i></span></div><div class="smap">' +
      bl.map(function (b) { return '<div data-k="' + esc(b.k) + '" style="grid-area:' + esc(b.area || 'auto') + '"><b>' + esc(b.t) + '</b><span>' + esc(b.sub || '') + '</span></div>'; }).join('') +
      '</div></div></div></div></div>';
    var btns = $$('.aud-tabs button', el), cells = $$('.smap>div', el);
    var draw = function (i) {
      cur = i; var hl = (au[i] || {}).hl || [];
      btns.forEach(function (b, j) { b.setAttribute('aria-selected', String(j === i)); });
      cells.forEach(function (x) { x.classList.toggle('hl', hl.indexOf(x.dataset.k) >= 0); });
    };
    btns.forEach(function (b, i) { var go = function () { user = true; draw(i); }; b.addEventListener('click', go); b.addEventListener('mouseenter', go); });
    if (au.length) draw(0);
    if (hasIO && !reduce && au.length > 1) {
      new IntersectionObserver(function (es) { vis = es[0].isIntersecting; }, { threshold: 0.35 }).observe(el);
      setInterval(function () { if (vis && !user && !d.hidden) draw((cur + 1) % au.length); }, 3400);
    }
  };

  // график: {"months":["Ноябрь",…],"lanes":[{"name":"…","color":"accent","fg":"#fff","bars":[{"id":"a","a":0.04,"b":1.6,"t":"1.1 Исследование","bg":"…","fg":"…"}]}],
  //  "marks":[{"id":"season","type":"band","a":4,"b":6,"label":"Строительный сезон"},{"id":"hol","type":"hatch","a":2,"b":2.26,"label":"…"},{"id":"dl","type":"line","a":1.61,"label":"20 декабря"}],
  //  "reasons":[{"t":"Весь план","txt":"…","hl":null,"show":["hol"]}]}
  B.gantt = function (el) {
    var c = cfg(el), M = c.months || [], n = M.length || 6, lanes = c.lanes || [], marks = c.marks || [], rs = c.reasons || [];
    var pc = function (v) { return (v / n * 100).toFixed(3) + '%'; };
    var gcols = 'grid-template-columns:repeat(' + n + ',minmax(0,1fr))';
    el.innerHTML = (rs.length ? '<div class="gantt-top"><div class="seg" role="tablist">' + rs.map(function (r, i) { return '<button type="button" role="tab" aria-selected="' + (i === 0) + '">' + esc(r.t) + '</button>'; }).join('') + '</div><p class="gantt-txt"></p></div>' : '') +
      '<div class="gantt-scroll"><div class="gantt"><div></div><div class="gm" style="' + gcols + '">' + M.map(function (m) { return '<span>' + esc(m) + '</span>'; }).join('') + '</div>' +
      '<div class="gn">' + lanes.map(function (l) { return '<div><i style="background:' + col(l.color) + '"></i>' + esc(l.name) + '</div>'; }).join('') + '</div>' +
      '<div class="gb"><div class="gcols" style="' + gcols + '">' + M.map(function () { return '<span></span>'; }).join('') + '</div>' +
      marks.map(function (m) {
        var pos = 'left:' + pc(m.a) + (m.type === 'line' ? '' : ';width:' + pc((m.b || m.a) - m.a));
        return '<div class="mark ' + esc(m.type || 'band') + '" data-mk="' + esc(m.id) + '" style="' + pos + '"><em>' + esc(m.label || '') + '</em></div>';
      }).join('') +
      '<div data-mg="70" style="position:relative">' + lanes.map(function (l) {
        return '<div class="lane">' + (l.bars || []).map(function (b) {
          return '<div class="gbar" data-m="x" data-id="' + esc(b.id || '') + '" style="left:' + pc(b.a) + ';width:' + pc(b.b - b.a) + ';background:' + col(b.bg || l.color) + ';color:' + safeCss(b.fg || l.fg || '#fff') + '"><span>' + esc(b.t) + '</span></div>';
        }).join('') + '</div>';
      }).join('') + '</div></div></div></div>';
    var btns = $$('.seg button', el), txt = el.querySelector('.gantt-txt');
    var draw = function (i) {
      var r = rs[i] || {}, hl = r.hl, show = r.show || [];
      btns.forEach(function (b, j) { b.setAttribute('aria-selected', String(j === i)); });
      if (txt) txt.textContent = r.txt || '';
      $$('.gbar', el).forEach(function (b) { b.style.opacity = !hl || hl.indexOf(b.dataset.id) >= 0 ? '1' : '.22'; });
      $$('.mark', el).forEach(function (m) { m.style.opacity = show.indexOf(m.dataset.mk) >= 0 ? '1' : '0'; });
    };
    btns.forEach(function (b, i) { b.addEventListener('click', function () { draw(i); }); });
    if (rs.length) draw(0); else $$('.mark', el).forEach(function (m) { m.style.opacity = '1'; });
  };

  // путь заявки: {"stages":["Заявка","Целевая","Замер","КП","Договор"],"keep":[0.7,0.68,0.66,0.64],"caption":"…","note":"…"}
  B.funnel = function (el) {
    var c = cfg(el), S = c.stages || ['Заявка', 'Целевая', 'Встреча', 'КП', 'Договор'], N = S.length;
    var KEEP = c.keep || S.slice(1).map(function () { return 0.67; });
    var HS = S.map(function (_, i) { return Math.pow(0.24, i / Math.max(1, N - 1)); });
    el.innerHTML = '<div class="funnel-box"><div class="cap"><span>' + esc(c.caption || '') + '</span><span>' + esc(c.note || '') + '</span></div><div class="funnel-cv"></div>' +
      '<div class="funnel-lbl" style="--n:' + N + '">' + S.map(function (s) { return '<span>' + esc(s) + '</span>'; }).join('') + '</div></div>';
    var host = el.querySelector('.funnel-cv'), cv = d.createElement('canvas'); cv.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block'; host.appendChild(cv);
    var ctx = cv.getContext('2d'); if (!ctx) return;
    // цвета берутся с самого блока: стиль страницы (data-kp-style) может задать свои --kb-* для полосы, в которой стоит схема
    var hcs = getComputedStyle(host), hv = function (n, fb) { return hcs.getPropertyValue(n).trim() || fb; };
    var GLOW = hv('--kb-hot', hv('--glow', '#8fdcc0')), ONDARK = hv('--kb-dot', hv('--on-dark', '#e6f1ec')), DARKBG = hv('--kb-bg', hv('--dark', '#0f1412'));
    var SEP = hv('--kb-sep', 'rgba(255,255,255,.14)'), DROP = hv('--kb-drop', '#7d8b85'), solid = false;
    var hex = function (h, a) { if (!/^#[0-9a-f]{3}([0-9a-f]{3})?$/i.test(h)) return h; h = h.replace('#', ''); if (h.length === 3) h = h.replace(/./g, '$&$&'); var n = parseInt(h, 16); return 'rgba(' + (n >> 16 & 255) + ',' + (n >> 8 & 255) + ',' + (n & 255) + ',' + a + ')'; };
    var Wd = 0, Ht = 0;
    var layout = function () { var r = Math.min(2, W.devicePixelRatio || 1); Wd = host.clientWidth; Ht = host.clientHeight; cv.width = Math.max(1, Math.round(Wd * r)); cv.height = Math.max(1, Math.round(Ht * r)); ctx.setTransform(r, 0, 0, r, 0, 0); };
    layout(); if (W.ResizeObserver) new ResizeObserver(function () { requestAnimationFrame(layout); }).observe(host);
    var sm = function (t) { return t * t * (3 - 2 * t); };
    var half = function (x) { var s = Math.max(0, Math.min(N - 0.001, x / Wd * N)), i = Math.floor(s), t = s - i, a = HS[i], b = HS[Math.min(N - 1, i + 1)], k = t < 0.78 ? 0 : sm((t - 0.78) / 0.22); return (a + (b - a) * k) * Ht * 0.44; };
    var P = [], acc = 0;
    var spawn = function (x) { P.push({ x: x, yn: Math.random() * 2 - 1, ph: Math.random() * 6.283, sp: 0.7 + Math.random() * 0.6, st: 0, drop: false, by: 0, dy: 0, vy: 0, a: 1 }); };
    var step = function () {
      if (Wd <= 0) return; var v = Math.max(0.6, Wd / 900);
      acc += 1.5; while (acc >= 1) { acc -= 1; spawn(-2); }
      for (var i = P.length - 1; i >= 0; i--) {
        var p = P[i];
        if (p.drop) { p.vy += 0.09; p.dy += p.vy; p.x += p.sp * v * 0.35; p.a -= 0.016; if (p.a <= 0) P.splice(i, 1); continue; }
        p.x += p.sp * v * 1.6;
        var s = Math.floor(p.x / Wd * N);
        if (s > p.st && s <= N - 1) { p.st = s; if (Math.random() > KEEP[s - 1]) { p.drop = true; p.by = Ht * 0.5 + p.yn * half(p.x) * 0.9; p.vy = -0.6 - Math.random() * 0.8; continue; } }
        if (p.x > Wd + 4) P.splice(i, 1);
      }
    };
    var draw = function (t) {
      if (Wd <= 0) return; ctx.clearRect(0, 0, Wd, Ht); if (solid) { ctx.fillStyle = DARKBG; ctx.fillRect(0, 0, Wd, Ht); } var cy = Ht * 0.5, x;
      ctx.beginPath(); ctx.moveTo(0, cy - half(0)); for (x = 8; x <= Wd; x += 8) ctx.lineTo(x, cy - half(x)); for (x = Wd; x >= 0; x -= 8) ctx.lineTo(x, cy + half(x)); ctx.closePath();
      ctx.fillStyle = hex(GLOW, 0.06); ctx.fill(); ctx.strokeStyle = hex(GLOW, 0.25); ctx.lineWidth = 1; ctx.stroke();
      ctx.setLineDash([2, 6]); ctx.strokeStyle = SEP;
      for (var i = 1; i < N; i++) { x = Math.round(i * Wd / N) + 0.5; ctx.beginPath(); ctx.moveTo(x, 4); ctx.lineTo(x, Ht - 4); ctx.stroke(); }
      ctx.setLineDash([]);
      for (i = 0; i < P.length; i++) {
        var p = P[i];
        if (p.drop) { ctx.globalAlpha = Math.max(0, p.a) * 0.55; ctx.fillStyle = DROP; ctx.fillRect(p.x, p.by + p.dy, 2, 2); continue; }
        var y = cy + p.yn * half(p.x) * 0.9 + Math.sin(t * 0.0016 + p.ph) * 1.6;
        if (p.st >= N - 1) { ctx.globalAlpha = 1; ctx.fillStyle = GLOW; ctx.beginPath(); ctx.arc(p.x, y, 2.4, 0, 6.283); ctx.fill(); }
        else { ctx.globalAlpha = 0.8; ctx.fillStyle = ONDARK; ctx.fillRect(p.x, y, 1.8, 1.8); }
      }
      ctx.globalAlpha = 1;
    };
    for (var i = 0; i < 700; i++) step();
    var vis = !hasIO, raf = 0;
    var tick = function (t) { raf = 0; if (!vis) return; step(); draw(t); raf = requestAnimationFrame(tick); };
    if (hasIO) new IntersectionObserver(function (es) { vis = es[0].isIntersecting; if (vis) { if (reduce) draw(0); else if (!raf) raf = requestAnimationFrame(tick); } }).observe(host);
    draw(0);
    d.addEventListener('kp:open', function () { requestAnimationFrame(function () { layout(); draw(0); }); });
    // при печати прозрачный холст выходит белым: заливаем его тёмным, после печати возвращаем прозрачность
    printHooks.push(function () { solid = true; layout(); draw(0); });
    W.addEventListener('afterprint', function () { solid = false; draw(0); });
  };

  // первый экран: фасад из панелей, линза показывает конструкцию за ним
  // data-tag="Внутри: подсистема и узлы" data-mode="rails|cells" data-cols="16" data-rows="10"
  B.wall = function (el) {
    var still = reduce || d.documentElement.classList.contains('og'); // снимок для превью — без вступления
    var C = Math.min(28, Math.max(4, +el.dataset.cols || 16)), R = Math.min(18, Math.max(3, +el.dataset.rows || 10)), mode = el.dataset.mode || 'rails';
    if (!d.getElementById('kw-style')) {
      var st = d.createElement('style'); st.id = 'kw-style';
      st.textContent = [
        '.kw-scene{position:absolute;inset:0;perspective:1500px;perspective-origin:60% 40%;overflow:hidden}',
        '.kw-wall{position:absolute;right:-4%;top:4%;width:min(78vw,1180px);aspect-ratio:1.6;display:grid;grid-template-columns:repeat(var(--C),1fr);grid-template-rows:repeat(var(--R),1fr);gap:1.2%;transform-style:preserve-3d;transform:rotateY(-33deg) rotateX(4deg) translateZ(0)}',
        '@media (max-aspect-ratio:1/1){.kw-wall{right:-30%;top:2%;width:150vw;transform:rotateY(-18deg) rotateX(4deg)}}',
        '.kw-t{position:relative;transform-style:preserve-3d;--k:clamp(0,calc(var(--p,0)*2.4 - var(--cx)*.8 - var(--ry)*.25),1);transform:rotateY(calc(var(--k)*180deg));transition:transform .3s linear}',
        '.kw-i{position:absolute;inset:0;transform-style:preserve-3d;transition:transform 1.3s cubic-bezier(.16,1,.3,1);transition-delay:var(--dl)}',
        '.kw-wall.pre .kw-i{transform:rotateY(180deg)}',
        '.kw-w{position:absolute;inset:0;transform-style:preserve-3d;animation:kwWave 7s ease-in-out infinite;animation-delay:var(--wd)}',
        '@keyframes kwWave{0%,100%{transform:rotateY(-9deg)}50%{transform:rotateY(9deg)}}',
        '.kw-f,.kw-b{position:absolute;inset:0;border-radius:3px;backface-visibility:hidden;-webkit-backface-visibility:hidden}',
        '.kw-f{background:linear-gradient(125deg,rgba(255,255,255,.9) 0%,rgba(255,255,255,0) 38%),linear-gradient(160deg,color-mix(in srgb,var(--glow) 16%,#eef2f0) 0%,#dde4e1 48%,#f4f7f6 62%,#cfd8d4 100%);box-shadow:inset 0 0 0 1px rgba(255,255,255,.7),0 1px 2px rgba(15,20,18,.05)}',
        '.kw-b{transform:rotateY(180deg);background:linear-gradient(160deg,var(--accent-d),var(--accent) 60%,color-mix(in srgb,var(--glow) 60%,var(--accent)))}',
        '.kw-x{position:absolute;inset:0;clip-path:circle(var(--lr,0px) at var(--lx,50%) var(--ly,50%));background:radial-gradient(circle at var(--lx,50%) var(--ly,50%),var(--dark-2) 0,var(--dark-2) calc(var(--lr,0px)*.55),#040908 var(--lr,0px))}',
        '.kw-x .kw-wall::before{content:"";position:absolute;inset:-8%;transform:translateZ(-90px);background:repeating-linear-gradient(0deg,color-mix(in srgb,var(--accent) 50%,transparent) 0 1px,transparent 1px 24px),repeating-linear-gradient(90deg,color-mix(in srgb,var(--accent) 50%,transparent) 0 1px,transparent 1px 24px)}',
        '.kw-o{position:relative;border-radius:3px;box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--glow) 60%,transparent);transform-style:preserve-3d}',
        '.kw-o.hot{background:color-mix(in srgb,var(--glow) 30%,transparent)}',
        '.kw-o.hot::after{content:"";position:absolute;left:50%;top:50%;width:6px;height:6px;margin:-3px;border-radius:50%;background:var(--glow);box-shadow:0 0 12px var(--glow)}',
        '.kw-rail{position:absolute;top:-4%;bottom:-4%;width:.45%;background:var(--accent);transform:translateZ(-26px)}',
        '.kw-hr{position:absolute;left:-2%;right:-2%;height:.5%;background:var(--accent);transform:translateZ(-40px)}',
        '.kw-br{position:absolute;width:.9%;height:2.4%;margin:-1.2% 0 0 -.45%;background:var(--glow);transform:translateZ(-58px)}',
        '.kw-ring{position:absolute;left:0;top:0;width:400px;height:400px;margin:-200px 0 0 -200px;border-radius:50%;pointer-events:none;opacity:0;box-shadow:0 0 0 1px var(--glow),0 0 70px 4px color-mix(in srgb,var(--glow) 28%,transparent);will-change:transform}',
        '.kw-tag{position:absolute;left:0;top:0;pointer-events:none;opacity:0;transition:opacity .35s ease;display:inline-flex;align-items:center;gap:8px;height:30px;padding:0 12px;border-radius:999px;background:var(--dark);color:var(--on-dark);font-size:13px;white-space:nowrap;will-change:transform}',
        '.kw-tag::before{content:"";width:6px;height:6px;border-radius:50%;background:var(--glow)}',
        '.kw-fade{opacity:0;transition:opacity 1.4s ease}.kw-fade.on{opacity:1}'
      ].join('');
      d.head.appendChild(st);
    }
    var tiles = '', outs = '', i, r, c2;
    for (r = 0; r < R; r++) for (c2 = 0; c2 < C; c2++) {
      var cx = (c2 / (C - 1)).toFixed(3), ry = (r / (R - 1)).toFixed(3);
      var dl = ((C - 1 - c2) * 0.045 + (R - 1 - r) * 0.03 + Math.random() * 0.08).toFixed(3) + 's';
      var wd = (-(c2 * 0.34 + r * 0.22)).toFixed(2) + 's';
      tiles += '<i class="kw-t" style="--cx:' + cx + ';--ry:' + ry + ';--dl:' + dl + ';--wd:' + wd + '"><i class="kw-i"><i class="kw-w"><b class="kw-f"></b><b class="kw-b"></b></i></i></i>';
      outs += '<i class="kw-o' + (mode === 'cells' && Math.random() < 0.13 ? ' hot' : '') + '"></i>';
    }
    var extra = '';
    if (mode === 'rails') {
      for (i = 0; i <= C; i++) extra += '<i class="kw-rail" style="left:' + (i / C * 100).toFixed(2) + '%"></i>';
      [0.2, 0.4, 0.6, 0.8].forEach(function (y) { extra += '<i class="kw-hr" style="top:' + (y * 100) + '%"></i>'; for (var k = 0; k <= C; k += 2) extra += '<i class="kw-br" style="left:' + (k / C * 100).toFixed(2) + '%;top:' + (y * 100) + '%"></i>'; });
    }
    el.innerHTML = '<div class="kw-scene kw-fade' + (still ? ' on' : '') + '"><div class="kw-wall' + (still ? '' : ' pre') + '" style="--C:' + C + ';--R:' + R + '">' + tiles + '</div></div>' +
      '<div class="kw-x"><div class="kw-scene"><div class="kw-wall" style="--C:' + C + ';--R:' + R + '">' + outs + extra + '</div></div></div>' +
      '<div class="kw-ring"></div><div class="kw-tag">' + esc(el.dataset.tag || (EN ? 'Inside' : 'Внутри')) + '</div>';
    var hero = el.closest('.hero') || el, wall = el.querySelector('.kw-wall'), x = el.querySelector('.kw-x'), ring = el.querySelector('.kw-ring'), tag = el.querySelector('.kw-tag');
    requestAnimationFrame(function () { el.querySelector('.kw-fade').classList.add('on'); requestAnimationFrame(function () { wall.classList.remove('pre'); }); });
    if (still) $$('.kw-w', el).forEach(function (w) { w.style.animation = 'none'; });
    var ptr = null, lz = { x: 0, y: 0, r: 0, init: false }, t0 = performance.now(), vis = true, raf = 0, bx = [], bxT = -1e9, side = -1;
    hero.addEventListener('pointermove', function (e) { if (e.pointerType === 'touch') return; var b = el.getBoundingClientRect(); ptr = { x: e.clientX - b.left, y: e.clientY - b.top }; });
    hero.addEventListener('pointerleave', function () { ptr = null; });
    if (hasIO) new IntersectionObserver(function (es) { vis = es[0].isIntersecting; if (vis && !raf) raf = requestAnimationFrame(tick); }).observe(el);
    function tick(now) {
      raf = 0; if (!vis) return;
      var time = (now - t0) / 1000, w = el.clientWidth, h = el.clientHeight, b = el.getBoundingClientRect(), wr = wall.getBoundingClientRect();
      var gx = wr.left - b.left + wr.width * 0.5, gy = wr.top - b.top + wr.height * 0.5, Rr = Math.max(110, Math.min(200, Math.min(w, h) * 0.21)), tx, ty, tr;
      if (now - bxT > 700) { bx = textBoxes(hero, el); bxT = now; }
      if (ptr) { tx = ptr.x; ty = ptr.y; tr = Rr; }
      else if (still) { tr = Rr * 0.75; var sp = stillSpot(w, h, relRect(wr, b), tr, bx); tx = sp[0]; ty = sp[1]; }
      else { tx = gx + Math.sin(time * 0.33) * w * 0.16; ty = gy + Math.sin(time * 0.51 + 1.3) * h * 0.13; tr = Rr * 0.82; }
      if (!still && time < 1.8) tr = 0;
      tr *= Math.max(0, 1 - heroP * 2.2);
      if (!lz.init) { lz.x = tx; lz.y = ty; lz.init = true; }
      var e1 = still ? 1 : 0.1, e2 = still ? 1 : 0.07;
      lz.x += (tx - lz.x) * e1; lz.y += (ty - lz.y) * e1; lz.r += (tr - lz.r) * e2;
      x.style.setProperty('--lx', lz.x.toFixed(1) + 'px'); x.style.setProperty('--ly', lz.y.toFixed(1) + 'px'); x.style.setProperty('--lr', Math.max(0, lz.r).toFixed(1) + 'px');
      ring.style.transform = 'translate(' + lz.x.toFixed(1) + 'px,' + lz.y.toFixed(1) + 'px) scale(' + Math.max(0, lz.r / 200).toFixed(4) + ')'; ring.style.opacity = lz.r > 3 ? '1' : '0';
      // подпись у линзы: справа снизу, а у края блока или над текстом первого экрана — с другой стороны
      var ts = tagSpot(lz.x, lz.y, lz.r, w, h, tag.offsetWidth || 180, tag.offsetHeight || 30, bx, side); side = ts.i;
      tag.style.transform = 'translate(' + ts.x.toFixed(1) + 'px,' + ts.y.toFixed(1) + 'px)'; tag.style.opacity = lz.r > 70 ? '1' : '0';
      raf = requestAnimationFrame(tick);
    }
    raf = requestAnimationFrame(tick);
  };

  /* ── Блоки пресета «Разработка» ─────────────────────────────────── */

  // первый экран: сайт в перспективе, под линзой — его каркас: разделы, данные, аналитика
  // {"url":"site.ru","tag":"Внутри: каркас и данные","shot":"img/site.png",
  //  "rows":[{"k":"nav","h":1,"t":"Шапка","note":"…"},{"k":"hero","h":4,"t":"…"},{"k":"cards","h":3,"cols":3,"t":"…"},{"k":"form","h":2,"t":"…"},{"k":"footer","h":1,"t":"…"}]}
  // k: nav, hero, cards, form, text, footer. shot — скриншот текущего сайта клиента (scripts/shot.sh), необязательно.
  B.blueprint = function (el) {
    var c = cfg(el), rows = c.rows || [
      { k: 'nav', h: 1, t: 'Шапка', note: 'меню · телефон · заявка' },
      { k: 'hero', h: 4, t: 'Первый экран', note: 'предложение · кнопка расчёта' },
      { k: 'cards', h: 3, cols: 3, t: 'Каталог', note: 'данные из учётной системы' },
      { k: 'form', h: 2, t: 'Заявка', note: 'форма → CRM · цель в Метрике' },
      { k: 'footer', h: 1, t: 'Подвал', note: 'контакты · документы' }];
    var outer = function (r) {
      var n = Math.min(6, Math.max(1, +r.cols || 3)), i, h = '';
      switch (r.k) {
        case 'nav': return '<i class="bp-logo"></i><span class="bp-links"><i></i><i></i><i></i><i></i></span><i class="bp-btn"></i>';
        case 'hero': return '<div class="bp-copy"><i class="bp-h"></i><i class="bp-h s"></i><i class="bp-t"></i><i class="bp-t s"></i><i class="bp-btn"></i></div><div class="bp-img"></div>';
        case 'cards': for (i = 0; i < n; i++) h += '<div class="bp-card"><div class="bp-img"></div><i class="bp-t"></i><i class="bp-t s"></i></div>'; return h;
        case 'form': return '<div class="bp-copy"><i class="bp-h s"></i><i class="bp-t"></i></div><div class="bp-fields"><i></i><i></i><i class="bp-btn"></i></div>';
        case 'footer': return '<span class="bp-links"><i></i><i></i><i></i></span>';
        default: return '<div class="bp-copy"><i class="bp-h s"></i><i class="bp-t"></i><i class="bp-t"></i><i class="bp-t s"></i></div>';
      }
    };
    var inner = function (r) {
      if (r.k === 'cards') { var h = '', n = Math.min(6, Math.max(1, +r.cols || 3)); for (var i = 0; i < n; i++) h += '<div class="bp-box"><b>' + (i ? '' : esc(r.t)) + '</b><em>' + (i ? '' : esc(r.note || '')) + '</em></div>'; return h; }
      return '<div class="bp-box' + (r.key ? ' k' : '') + '"><b>' + esc(r.t) + '</b><em>' + esc(r.note || '') + '</em></div>';
    };
    var dev = function (isIn) {
      var page = !isIn && c.shot ? '<img src="' + esc(c.shot) + '" alt="">' : rows.map(function (r) { return '<div class="bp-row bp-' + esc(r.k) + '" style="flex:' + (+r.h || 1) + '">' + (isIn ? inner(r) : outer(r)) + '</div>'; }).join('');
      return '<div class="bp-dev"><div class="bp-bar"><span><i></i><i></i><i></i></span><em>' + esc(c.url || '') + '</em></div><div class="bp-page">' + page + '</div></div>';
    };
    el.innerHTML = '<div class="bp-scene">' + dev(false) + '</div><div class="bp-x"><div class="bp-scene">' + dev(true) + '</div></div><div class="lens-ring"></div><div class="lens-tag">' + esc(c.tag || (EN ? 'Inside: wireframe' : 'Внутри: каркас')) + '</div>';
    lens(el, el.querySelector('.bp-dev'), el.querySelector('.bp-x'), el.querySelector('.lens-ring'), el.querySelector('.lens-tag'));
  };

  // текст первого экрана (заголовок, подзаголовок, подписи, кнопки) — прямоугольники относительно блока el.
  // Линза в статичном кадре и подпись у линзы его не закрывают
  function textBoxes(hero, el) {
    var root = hero.querySelector('.hero-in'), out = [];
    if (!root || !d.createRange || !d.createTreeWalker) return out;
    var b = el.getBoundingClientRect(), rg = d.createRange(), walk = d.createTreeWalker(root, 4), n; // 4 — только текст
    var push = function (r) { if (r.width > 0 && r.height > 0) out.push([r.left - b.left - 8, r.top - b.top - 8, r.right - b.left + 8, r.bottom - b.top + 8]); };
    while ((n = walk.nextNode())) if (/\S/.test(n.nodeValue)) { rg.selectNodeContents(n); [].forEach.call(rg.getClientRects(), push); }
    $$('a, button', root).forEach(function (a) { push(a.getBoundingClientRect()); });
    return out;
  }
  function overlap(bx, x0, y0, x1, y1) {
    var s = 0;
    for (var i = 0; i < bx.length; i++) { var q = bx[i], w = Math.min(x1, q[2]) - Math.max(x0, q[0]), h = Math.min(y1, q[3]) - Math.max(y0, q[1]); if (w > 0 && h > 0) s += w * h; }
    return s;
  }
  // статичный кадр: линза над видимой частью цели t (прямоугольник относительно el), ближе к её середине и мимо текста
  function stillSpot(w, h, t, r, bx) {
    var x0 = Math.max(0, t.left), y0 = Math.max(0, t.top), x1 = Math.min(w, t.right), y1 = Math.min(h, t.bottom);
    if (x1 - x0 < 40 || y1 - y0 < 40) { x0 = 0; y0 = 0; x1 = w; y1 = h; } // цель за краем — берём весь блок
    var cx = (x0 + x1) / 2, cy = y0 + (y1 - y0) * 0.45, q = r * 0.89, best = [cx, cy], bs = Infinity;
    var fit = function (v, n) { return Math.max(Math.min(r, n / 2), Math.min(Math.max(n - r, n / 2), v)); }; // круг целиком в блоке
    for (var i = 0; i <= 8; i++) for (var j = 0; j <= 6; j++) {
      var px = fit(x1 - x0 > 2 * r ? x0 + r + (x1 - x0 - 2 * r) * i / 8 : cx, w), py = fit(y1 - y0 > 2 * r ? y0 + r + (y1 - y0 - 2 * r) * j / 6 : cy, h);
      var s = overlap(bx, px - q, py - q, px + q, py + q) * 40 + (px - cx) * (px - cx) + (py - cy) * (py - cy);
      if (s < bs) { bs = s; best = [px, py]; }
    }
    return best;
  }
  // подпись у линзы: справа снизу, а если там край блока или текст первого экрана — слева снизу, справа или слева сверху
  function tagSpot(x, y, r, w, h, tw, th, bx, prev) {
    var k = r * 0.7071, P = [[x + k + 8, y + k - 6], [x - k - 8 - tw, y + k - 6], [x + k + 8, y - k - th + 6], [x - k - 8 - tw, y - k - th + 6]], sc = [], best = 0;
    for (var i = 0; i < 4; i++) {
      var p = P[i], out = Math.max(0, 8 - p[0]) + Math.max(0, p[0] + tw + 8 - w) + Math.max(0, 8 - p[1]) + Math.max(0, p[1] + th + 8 - h);
      sc[i] = overlap(bx, p[0], p[1], p[0] + tw, p[1] + th) + out * th;
      if (sc[i] < sc[best]) best = i;
    }
    if (prev >= 0 && sc[prev] <= sc[best]) best = prev; // подпись не перескакивает, пока на прежнем месте ей не хуже
    return { i: best, x: Math.max(8, Math.min(w - tw - 8, P[best][0])), y: Math.max(8, Math.min(h - th - 8, P[best][1])) };
  }
  var relRect = function (r, b) { return { left: r.left - b.left, top: r.top - b.top, right: r.right - b.left, bottom: r.bottom - b.top }; };

  // линза для первого экрана: следует за курсором, без курсора плавает около цели,
  // в статичном кадре (снимок, «уменьшить движение») стоит над целью и не закрывает заголовок
  function lens(el, target, x, ring, tag) {
    var still = reduce, hero = el.closest('.hero') || el, ptr = null, lz = { x: 0, y: 0, r: 0, init: false }, t0 = performance.now(), vis = true, raf = 0;
    var bx = [], bxT = -1e9, side = -1;
    hero.addEventListener('pointermove', function (e) { if (e.pointerType === 'touch') return; var b = el.getBoundingClientRect(); ptr = { x: e.clientX - b.left, y: e.clientY - b.top }; });
    hero.addEventListener('pointerleave', function () { ptr = null; });
    if (hasIO) new IntersectionObserver(function (es) { vis = es[0].isIntersecting; if (vis && !raf) raf = requestAnimationFrame(tick); }).observe(el);
    function tick(now) {
      raf = 0; if (!vis) return;
      var time = (now - t0) / 1000, w = el.clientWidth, h = el.clientHeight, b = el.getBoundingClientRect(), wr = target.getBoundingClientRect();
      var gx = wr.left - b.left + wr.width * 0.5, gy = wr.top - b.top + wr.height * 0.45, Rr = Math.max(110, Math.min(200, Math.min(w, h) * 0.21)), tx, ty, tr;
      if (now - bxT > 700) { bx = textBoxes(hero, el); bxT = now; } // текст сдвигается при вступлении и смене ширины
      if (ptr) { tx = ptr.x; ty = ptr.y; tr = Rr; }
      else if (still) { tr = Rr * 0.75; var sp = stillSpot(w, h, relRect(wr, b), tr, bx); tx = sp[0]; ty = sp[1]; }
      else { tx = gx + Math.sin(time * 0.33) * wr.width * 0.28; ty = gy + Math.sin(time * 0.51 + 1.3) * wr.height * 0.26; tr = Rr * 0.82; }
      if (!still && time < 1.4) tr = 0;
      tr *= Math.max(0, 1 - heroP * 2.2);
      if (!lz.init) { lz.x = tx; lz.y = ty; lz.init = true; }
      var e1 = still ? 1 : 0.1, e2 = still ? 1 : 0.07;
      lz.x += (tx - lz.x) * e1; lz.y += (ty - lz.y) * e1; lz.r += (tr - lz.r) * e2;
      x.style.setProperty('--lx', lz.x.toFixed(1) + 'px'); x.style.setProperty('--ly', lz.y.toFixed(1) + 'px'); x.style.setProperty('--lr', Math.max(0, lz.r).toFixed(1) + 'px');
      ring.style.transform = 'translate(' + lz.x.toFixed(1) + 'px,' + lz.y.toFixed(1) + 'px) scale(' + Math.max(0, lz.r / 200).toFixed(4) + ')'; ring.style.opacity = lz.r > 3 ? '1' : '0';
      var ts = tagSpot(lz.x, lz.y, lz.r, w, h, tag.offsetWidth || 180, tag.offsetHeight || 30, bx, side); side = ts.i;
      tag.style.transform = 'translate(' + ts.x.toFixed(1) + 'px,' + ts.y.toFixed(1) + 'px)'; tag.style.opacity = lz.r > 70 ? '1' : '0';
      raf = requestAnimationFrame(tick);
    }
    raf = requestAnimationFrame(tick);
  }

  // приоритеты: {"cols":[{"t":"Первая версия","sub":"без этого не запускаемся","key":true,"items":[{"t":"Каталог","w":3,"why":"…"}]}],"legend":"…"}
  // w — трудоёмкость от 1 до 5
  B.scope = function (el) {
    var c = cfg(el), cols = c.cols || [];
    el.innerHTML = '<div class="scope" data-mg="90">' + cols.map(function (k) {
      var it = k.items || [];
      return '<div class="sc-col' + (k.key ? ' key' : '') + '" data-m="up"><div class="sc-h"><div><b>' + esc(k.t) + '</b><span>' + esc(k.sub || '') + '</span></div><i>' + it.length + '</i></div>' +
        it.map(function (x) {
          var w = Math.max(0, Math.min(5, x.w || 0));
          return '<div class="sc-it"><div class="sc-t"><b>' + esc(x.t) + '</b><span class="sc-w" title="' + (EN ? 'Effort ' + w + ' of 5' : 'Трудоёмкость ' + w + ' из 5') + '">' + [0, 1, 2, 3, 4].map(function (j) { return '<i' + (j < w ? ' class="on"' : '') + '></i>'; }).join('') + '</span></div>' + (x.why ? '<p>' + esc(x.why) + '</p>' : '') + '</div>';
        }).join('') + '</div>';
    }).join('') + '</div>' + (c.legend ? '<p class="note" style="margin-top:14px">' + esc(c.legend) + '</p>' : '');
  };

  // целевые показатели: {"items":[{"p":0.9,"text":"90+","label":"…","note":"…"}]}  p — заполнение кольца от 0 до 1
  B.gauges = function (el) {
    var c = cfg(el), it = c.items || [], L = 2 * Math.PI * 52;
    el.innerHTML = '<div class="gauges" data-mg="90">' + it.map(function (g) {
      var p = Math.max(0, Math.min(1, g.p || 0));
      return '<div class="gauge" data-m="up"><div class="g-ring"><svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="52" class="tr"/><circle cx="60" cy="60" r="52" class="v" data-off="' + (L * (1 - p)).toFixed(1) + '" style="stroke-dasharray:' + L.toFixed(1) + ';stroke-dashoffset:' + L.toFixed(1) + '"/></svg><b>' + esc(g.text) + '</b></div><div class="g-l">' + esc(g.label) + '</div>' + (g.note ? '<div class="g-n">' + esc(g.note) + '</div>' : '') + '</div>';
    }).join('') + '</div>';
    var done = false, go = function () { if (done) return; done = true; $$('circle.v', el).forEach(function (v, i) { setTimeout(function () { v.style.strokeDashoffset = v.dataset.off; }, reduce ? 0 : 300 + i * 140); }); };
    printHooks.push(function () { done = true; $$('circle.v', el).forEach(function (v) { v.style.transition = 'none'; v.style.strokeDashoffset = v.dataset.off; }); });
    if (!hasIO || reduce) go();
    else { var io = new IntersectionObserver(function (es) { if (es[0].isIntersecting) { io.disconnect(); go(); } }, { threshold: 0.3 }); io.observe(el); setTimeout(function () { if (!ioAlive) go(); }, 4200); d.addEventListener('kp:open', function () { setTimeout(function () { var r = el.getBoundingClientRect(); if (r.top < innerHeight && r.bottom > 0) go(); }, 700); }); }
  };

  // было — стало: {"before":{"t":"Сейчас","total":"≈ 40 минут на заказ","steps":["…"]},"after":{"t":"После","total":"≈ 5 минут","steps":["…"]}}
  B.flow = function (el) {
    var c = cfg(el);
    var row = function (r, cls) {
      var s = r.steps || [];
      return '<div class="fl-row ' + cls + '"><div class="fl-h"><span class="fl-t">' + esc(r.t || '') + '</span><div><b class="numeral m">' + s.length + '</b><span>' + esc(plural(s.length, (c.word || (EN ? 'step|steps|steps' : 'шаг|шага|шагов')).split('|'))) + '</span></div>' + (r.total ? '<em>' + esc(r.total) + '</em>' : '') + '</div>' +
        '<ol class="fl-steps" data-mg="70">' + s.map(function (t, i) { return '<li data-m="up"><i>' + (i + 1) + '</i><span>' + esc(t) + '</span></li>'; }).join('') + '</ol></div>';
    };
    el.innerHTML = '<div class="flow">' + row(c.before || {}, 'before') + row(c.after || {}, 'after') + '</div>';
  };

  // архитектура: {"layers":[{"t":"Кто пользуется","items":[{"t":"Покупатель","sub":"…","key":false}]}]}
  B.arch = function (el) {
    var c = cfg(el), L = c.layers || [];
    el.innerHTML = '<div class="arch">' + L.map(function (l, i) {
      return (i ? '<div class="ar-link" aria-hidden="true"><span></span><span><i></i><i></i><i></i></span></div>' : '') +
        '<div class="ar-layer" data-m="up"><div class="ar-l"><span>' + String(i + 1).padStart(2, '0') + '</span>' + esc(l.t) + '</div><div class="ar-items">' +
        (l.items || []).map(function (it) { return '<div class="ar-it' + (it.key ? ' key' : '') + '"><b>' + esc(it.t) + '</b>' + (it.sub ? '<span>' + esc(it.sub) + '</span>' : '') + '</div>'; }).join('') + '</div></div>';
    }).join('') + '</div>';
  };

  /* ── 6. Запуск и свои блоки страницы ────────────────────────────── */
  var render = function (el) {
    if (el._kb) return;
    var f = B[el.dataset.kb];
    if (!f) return; // своего блока ещё нет: его зарегистрирует KPBlocks.add
    el._kb = true;
    try { f(el, API); } catch (e) { console.error('kp-blocks: ошибка в блоке', el.dataset.kb, e); }
  };
  // Свой блок (например, уникальный первый экран) живёт в assets/hero.js страницы, подключённом после этого файла:
  //   KPBlocks.add('имя', function (el, kb) { … });   и в разметке <div data-kb="имя">
  // kb — готовые детали: kb.lens(el, target, xLayer, ring, tag), kb.cfg(el) — JSON блока, kb.col('accent'), kb.css('--glow'),
  // kb.esc(text), kb.anim(el, keyframes, сек, задержка), kb.plural(n, ['шаг','шага','шагов']), kb.still — снимок или «уменьшить движение»,
  // kb.en — английская страница, kb.onPrint(fn) — что дорисовать перед печатью.
  var API = { lens: lens, cfg: cfg, col: col, css: css, esc: esc, anim: anim, plural: plural, still: reduce, en: EN,
    onPrint: function (f) { printHooks.push(f); },
    add: function (name, fn) {
      name = String(name).replace(/[^\w-]/g, ''); if (!name || typeof fn !== 'function') return;
      B[name] = fn; $$('[data-kb="' + name + '"]').forEach(render);
      if (rvIO) revealIn(d.body, true);
    } };
  W.KPBlocks = API;
  $$('[data-kb]').forEach(render);
  // блоки дорисовали элементы с data-m — подключаем их к появлению
  if (rvIO) revealIn(d.body, true);
  W.addEventListener('load', function () { $$('[data-kb]').forEach(function (el) { if (!el._kb) console.warn('kp-blocks: неизвестный блок', el.dataset.kb); }); });
})();
