/* kp-studio · графики для коммерческих предложений · by Mindhalla · MIT
 *
 * Шесть честных графиков без библиотек. Почти всё рисуется HTML-блоками,
 * поэтому подписи остаются читаемыми на телефоне. Цвета берутся из CSS-переменных страницы.
 *
 *   KPCharts.line(el,     { values:[..], ticks:[[0,'1'],[11,'12']], peak:'лучший день', unit:'' })
 *   KPCharts.percent(el,  { value:85, label:'приняли рекомендации' })        // сетка 10×10, 1 клетка = 1%
 *   KPCharts.timeline(el, { from:2020, to:2026.8, items:[{name,sub,start,end}], ticks:[[2020,'2020'],..] })
 *                                                   // end:null = идёт сейчас; ticks необязательны (по умолчанию годы)
 *   KPCharts.months(el,   { labels:['Ноя',..], unit:'тыс ₽', series:[{name,color,values:[..]}] })
 *   KPCharts.units(el,    { groups:[{name, items:['Проект 1', ..]}] })     // 1 квадрат = 1 единица
 *   KPCharts.bars(el,     { unit:'%', items:[{label, value, note}] })    // note — мелкая подпись под названием строки
 *
 * Цвета рядов: hex или слово палитры (accent, ink, light, glow, soft…). На странице с lang="en" тысячи делятся запятой.
 *
 * Правила честности: длина и площадь пропорциональны значению, оси не обрезаются,
 * тестовые данные подписываются в .csub карточки.
 */
(function (root) {
  'use strict';
  var d = document;
  // снимки (?og=1, ?open=all) рисуются сразу и без анимации, как при «уменьшить движение»
  var reduce = (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) || /[?&](og=1|open=all)/.test(location.search);
  var hasIO = 'IntersectionObserver' in window;
  var css = function (name, fb) { var v = getComputedStyle(d.documentElement).getPropertyValue(name).trim(); return v || fb; };
  var INK = function () { return css('--ink', '#1C1C1A'); };
  var ACC = function () { return css('--accent', '#2B6353'); };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var safeCss = function (v) { return String(v == null ? '' : v).replace(/[^#\w(),.%\s-]/g, ''); };
  var EN = /^en/i.test(d.documentElement.lang || '');
  var fmt = function (v) { return String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g, EN ? ',' : '\u00a0'); };
  // цвет из данных: слово палитры (accent, ink, light…) или значение CSS
  var PAL = { accent: '--accent', 'accent-d': '--accent-d', 'accent-dd': '--accent-dd', light: '--accent-ll', mint: '--accent-ll', glow: '--glow', ink: '--ink', dark: '--dark', soft: '--soft2', line: '--line' };
  var col = function (c) { return PAL[c] ? 'var(' + PAL[c] + ')' : safeCss(c); };

  // одноразовые стили модуля
  if (!d.getElementById('kc-style')) {
    var st = d.createElement('style'); st.id = 'kc-style';
    st.textContent = [
      '.kc{font-variant-numeric:tabular-nums}',
      '.kc-anim{animation:kcIn .8s cubic-bezier(.22,1,.36,1) both}',
      '@keyframes kcIn{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}',
      '.kc-grow{transform-origin:left center;animation:kcGrow .9s cubic-bezier(.22,1,.36,1) both}',
      '.kc-rise{transform-origin:center bottom;animation:kcRise .9s cubic-bezier(.22,1,.36,1) both}',
      '@keyframes kcGrow{from{transform:scaleX(0)}to{transform:none}}',
      '@keyframes kcRise{from{transform:scaleY(0)}to{transform:none}}',
      '.kc-draw{stroke-dasharray:1;stroke-dashoffset:1;animation:kcDraw 1.2s cubic-bezier(.22,1,.36,1) both}',
      '@keyframes kcDraw{to{stroke-dashoffset:0}}',
      '@media (prefers-reduced-motion:reduce){.kc-anim,.kc-grow,.kc-rise,.kc-draw{animation:none!important;stroke-dashoffset:0}}',
      '@media print{.kc-anim,.kc-grow,.kc-rise,.kc-draw{animation:none!important;stroke-dashoffset:0!important}}',
      /* months */
      '.kc-months{display:grid;gap:clamp(6px,1.2vw,16px);align-items:end}',
      '.kc-months .col{display:flex;flex-direction:column;gap:8px;min-width:0}',
      '.kc-months .v{font-size:clamp(16px,1.6vw,24px);font-weight:500;letter-spacing:-.02em;line-height:1.2}',
      '.kc-months .stack{height:clamp(200px,22vw,300px);display:flex;flex-direction:column-reverse;gap:3px}',
      '.kc-months .kc-seg{border-radius:8px;transition:height .7s cubic-bezier(.16,1,.3,1)}',
      '.kc-months .m{font-size:14px;color:var(--mute,#5E5D57)}',
      '.kc-legend{display:flex;flex-wrap:wrap;gap:8px 16px;margin-top:16px;font-size:14px;line-height:20px}',
      '.kc-legend i{display:inline-block;width:12px;height:12px;border-radius:3px;margin-right:8px;vertical-align:-1px}',
      /* timeline */
      '.kc-tl{display:grid;grid-template-columns:minmax(96px,30%) minmax(0,1fr);gap:0 16px;font-size:14px;line-height:20px}',
      '.kc-tl .nm{padding:10px 0;border-top:1px solid rgba(28,28,26,.08)}',
      '.kc-tl .nm b{display:block;font-size:15px}',
      '.kc-tl .nm small{color:var(--mute,#5E5D57)}',
      '.kc-tl .tr{position:relative;border-top:1px solid rgba(28,28,26,.08)}',
      '.kc-tl .kc-bar{position:absolute;top:50%;height:10px;margin-top:-5px;border-radius:999px}',
      '.kc-tl .now{position:absolute;top:0;bottom:0;border-left:1.5px dashed currentColor;opacity:.5}',
      '.kc-tl .axis{position:relative;height:24px;grid-column:2;font-size:12px;color:var(--mute,#5E5D57)}',
      '.kc-tl .axis span{position:absolute;transform:translateX(-50%);top:6px}',
      /* units */
      '.kc-units{display:flex;flex-direction:column;gap:14px}',
      '.kc-units .g{display:grid;grid-template-columns:minmax(110px,32%) minmax(0,1fr);gap:12px;align-items:center}',
      '.kc-units .gl{font-size:15px;font-weight:700}',
      '.kc-units .gl span{font-weight:500;color:var(--mute,#5E5D57)}',
      '.kc-units .cells{display:flex;flex-wrap:wrap;gap:6px}',
      '.kc-units .c{width:22px;height:22px;border-radius:6px}',
      /* percent */
      '.kc-pct{display:grid;grid-template-columns:auto minmax(0,1fr);gap:16px 24px;align-items:center}',
      '.kc-pct .kc-grid{display:grid;grid-template-columns:repeat(10,1fr);gap:3px;width:min(200px,46vw)}',
      '.kc-pct .kc-grid i{aspect-ratio:1;border-radius:3px}',
      '.kc-pct .big{font-size:clamp(40px,6vw,64px);line-height:1;font-weight:700;letter-spacing:-.04em}',
      '.kc-pct .lb{margin-top:8px;font-size:15px;color:var(--mute,#5E5D57)}',
      /* bars */
      '.kc-bars{display:flex;flex-direction:column;gap:12px}',
      '.kc-bars .r{display:grid;grid-template-columns:minmax(100px,32%) minmax(0,1fr) auto;gap:12px;align-items:center;font-size:15px}',
      '.kc-bars .t{height:12px;border-radius:999px;background:rgba(28,28,26,.06);overflow:hidden}',
      '.kc-bars .f{height:100%;border-radius:999px}',
      '.kc-bars .val{font-weight:700;white-space:nowrap}',
      '.kc-bars small{display:block;margin-top:2px;font-size:13px;line-height:1.3;color:var(--mute,#5E5D57)}'
    ].join('');
    d.head.appendChild(st);
  }

  // рисуем, когда блок появился на экране: сразу, если он уже виден или наблюдателя нет;
  // если наблюдатель не ответил за 4 с (фоновые вкладки, скриншоты), рисуем всё равно
  // если до появления на экране график вызвали несколько раз (калькулятор), рисуется последняя версия
  var pending = [];
  // печать: всё, что ждало появления на экране, рисуем сразу
  function flush() { pending.splice(0).forEach(function (go) { go(); }); }
  addEventListener('beforeprint', flush);
  function whenVisible(el, fn) {
    el._kcFn = fn;
    if (!hasIO || reduce || el._kcDrawn) { el._kcDrawn = true; fn(); return; }
    var r = el.getBoundingClientRect();
    if (innerHeight > 0 && r.top < innerHeight * 0.9 && r.bottom > 0) { el._kcDrawn = true; fn(); return; }
    if (el._kcWait) return;
    el._kcWait = true;
    var alive = false, io;
    var go = function () { if (io) io.disconnect(); if (el._kcDrawn) return; el._kcDrawn = true; el._kcFn(); };
    io = new IntersectionObserver(function (es) { alive = true; if (es[0].isIntersecting) go(); }, { threshold: 0.25 });
    io.observe(el);
    pending.push(go);
    setTimeout(function () { if (!alive) go(); }, 4000);
  }
  var target = function (el) { return typeof el === 'string' ? d.querySelector(el) : el; };

  /* ── Линия по дням или месяцам ─────────────────────────────────────── */
  function line(el, o) {
    el = target(el); if (!el) return;
    whenVisible(el, function () {
      var v = o.values || [], n = v.length, max = Math.max.apply(null, v.concat([1]));
      var W = 400, H = 200, L = 16, R = 384, B = 160, T = 28;
      var x = function (i) { return L + (n > 1 ? i * (R - L) / (n - 1) : 0); };
      var y = function (val) { return B - val / max * (B - T); };
      var pts = v.map(function (val, i) { return x(i).toFixed(1) + ' ' + y(val).toFixed(1); }).join(' L ');
      var peak = v.indexOf(max), s = '';
      s += '<line x1="' + L + '" y1="' + B + '" x2="' + R + '" y2="' + B + '" stroke="rgba(28,28,26,.18)"/>';
      for (var i = 0; i < n; i++) s += '<line x1="' + x(i) + '" y1="' + B + '" x2="' + x(i) + '" y2="' + (B - 6) + '" stroke="rgba(28,28,26,.2)" stroke-width=".6"/>';
      s += '<path class="kc-draw" pathLength="1" d="M' + pts + '" fill="none" stroke="' + INK() + '" stroke-width="1.2"/>';
      v.forEach(function (val, i) {
        var big = i === peak;
        s += '<circle class="kc-anim" style="animation-delay:' + (0.15 + i * 0.025) + 's" cx="' + x(i) + '" cy="' + y(val) + '" r="' + (big ? 4.5 : 2.3) + '" fill="' + (big ? ACC() : INK()) + '"><title>' + esc((o.titles && o.titles[i]) || (i + 1) + ': ' + val + (o.unit || '')) + '</title></circle>';
      });
      if (o.peak) s += '<text x="' + x(peak) + '" y="' + (y(max) - 12) + '" text-anchor="middle" font-size="11" font-weight="700" fill="' + ACC() + '" style="paint-order:stroke;stroke:#fff;stroke-width:3px">' + esc(o.peak) + '</text>';
      (o.ticks || []).forEach(function (t) { s += '<text x="' + x(t[0]) + '" y="' + (B + 18) + '" text-anchor="middle" font-size="11" font-weight="600" fill="#6A6963">' + esc(t[1]) + '</text>'; });
      el.innerHTML = '<svg class="kc" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(o.label || (EN ? 'Line chart' : 'Линейный график')) + '">' + s + '</svg>';
    });
  }

  /* ── Доля в процентах: сетка 10×10, 1 клетка = 1% ──────────────────── */
  function percent(el, o) {
    el = target(el); if (!el) return;
    whenVisible(el, function () {
      var val = Math.max(0, Math.min(100, Math.round(o.value))), cells = '';
      for (var i = 0; i < 100; i++) {
        var on = i < val;
        cells += '<i class="kc-anim" style="animation-delay:' + (i * 0.008) + 's;background:' + (on ? ACC() : 'rgba(28,28,26,.08)') + '"></i>';
      }
      el.innerHTML = '<div class="kc kc-pct" role="img" aria-label="' + esc(val + '% ' + (o.label || '')) + '"><div class="kc-grid">' + cells + '</div>' +
        '<div><div class="big">' + val + '%</div><div class="lb">' + esc(o.label || '') + '</div></div></div>';
    });
  }

  /* ── Полосы времени: опыт, вехи, этапы ─────────────────────────────── */
  function timeline(el, o) {
    el = target(el); if (!el) return;
    whenVisible(el, function () {
      var from = o.from, to = o.to, span = to - from;
      var pc = function (t) { return ((t - from) / span * 100).toFixed(2) + '%'; };
      var h = '<div class="kc kc-tl">';
      (o.items || []).forEach(function (it, i) {
        var end = it.end == null ? to : it.end, live = it.end == null;
        h += '<div class="nm"><b>' + esc(it.name) + '</b>' + (it.sub ? '<small>' + esc(it.sub) + '</small>' : '') + '</div>';
        h += '<div class="tr"><div class="kc-bar kc-grow" title="' + esc(it.name) + '" style="left:' + pc(it.start) + ';width:' + ((end - it.start) / span * 100).toFixed(2) + '%;background:' + (live ? ACC() : INK()) + ';animation-delay:' + (0.1 + i * 0.08) + 's"></div></div>';
      });
      h += '<div class="axis">';
      if (o.ticks) o.ticks.forEach(function (t) { h += '<span style="left:' + pc(t[0]) + '">' + esc(t[1]) + '</span>'; });
      else for (var y = Math.ceil(from); y <= Math.floor(to); y++) h += '<span style="left:' + pc(y) + '">' + y + '</span>';
      h += '</div></div>';
      el.innerHTML = h;
    });
  }

  /* ── Платежи по месяцам: столбцы с разбивкой по направлениям ───────── */
  function months(el, o) {
    el = target(el); if (!el) return;
    var draw = function () {
      var labels = o.labels || [], series = o.series || [];
      var totals = labels.map(function (_, i) { return series.reduce(function (a, s) { return a + (s.values[i] || 0); }, 0); });
      var max = o.max || Math.max.apply(null, totals.concat([1]));
      var h = '<div class="kc kc-months" style="grid-template-columns:repeat(' + labels.length + ',minmax(0,1fr))">';
      labels.forEach(function (m, i) {
        h += '<div class="col"><span class="v">' + (totals[i] ? fmt(totals[i]) : '—') + '</span><div class="stack">';
        series.forEach(function (s) {
          var v = s.values[i] || 0;
          if (!v) return;
          h += '<div class="kc-seg" title="' + esc(s.name + ': ' + fmt(v) + ' ' + (o.unit || '')) + '" style="height:' + (v / max * 100).toFixed(2) + '%;background:' + (col(s.color) || ACC()) + '"></div>';
        });
        h += '</div><span class="m">' + esc(m) + '</span></div>';
      });
      h += '</div><div class="kc-legend">' + series.map(function (s) { return '<span><i style="background:' + (col(s.color) || ACC()) + '"></i>' + esc(s.name) + '</span>'; }).join('') + '</div>';
      el.innerHTML = h;
    };
    if (el._kcDrawn || !hasIO || reduce) { el._kcDrawn = true; draw(); } else whenVisible(el, draw);
  }

  /* ── Единицы: один квадрат = один проект, клиент, объект ───────────── */
  function units(el, o) {
    el = target(el); if (!el) return;
    whenVisible(el, function () {
      var shades = o.colors || [INK(), ACC(), '#8F8E88', '#B0AFA9', '#C9C8C1'];
      var k = 0, h = '<div class="kc kc-units">';
      (o.groups || []).forEach(function (g, gi) {
        h += '<div class="g"><div class="gl">' + esc(g.name) + ' <span>· ' + g.items.length + '</span></div><div class="cells">';
        g.items.forEach(function (it) { h += '<span class="c kc-anim" title="' + esc(it) + '" style="background:' + col(shades[gi % shades.length]) + ';animation-delay:' + (k++ * 0.03) + 's"></span>'; });
        h += '</div></div>';
      });
      el.innerHTML = h + '</div>';
    });
  }

  /* ── Горизонтальные полосы: сравнение до 8 значений ────────────────── */
  function bars(el, o) {
    el = target(el); if (!el) return;
    whenVisible(el, function () {
      var items = o.items || [], max = o.max || Math.max.apply(null, items.map(function (i) { return i.value; }).concat([1]));
      el.innerHTML = '<div class="kc kc-bars">' + items.map(function (it, i) {
        return '<div class="r"><span>' + esc(it.label) + (it.note ? '<small>' + esc(it.note) + '</small>' : '') + '</span><span class="t"><span class="f kc-grow" style="display:block;width:' + (it.value / max * 100).toFixed(2) + '%;background:' + (i === 0 ? ACC() : INK()) + ';animation-delay:' + (0.1 + i * 0.08) + 's"></span></span><span class="val">' + fmt(it.value) + (o.unit ? ' ' + esc(o.unit) : '') + '</span></div>';
      }).join('') + '</div>';
    });
  }

  root.KPCharts = { line: line, percent: percent, timeline: timeline, months: months, units: units, bars: bars, flush: flush };
})(window);
