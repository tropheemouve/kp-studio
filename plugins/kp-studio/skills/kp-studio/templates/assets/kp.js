/* kp-studio · поведение страницы · by Mindhalla · MIT
 * Без зависимостей. Подключается в конце <body>, после kp-charts.js.
 * Всё, что прячет контент, включается только когда браузер умеет это показать обратно.
 */
(function () {
  'use strict';
  var d = document;
  // снимок для превью в мессенджерах (og.sh): без строки фактов, чтобы ничего не обрезалось по краю
  if (/[?&]og=1/.test(location.search)) d.documentElement.classList.add('og');
  // в снимке для превью (?og=1) всё показывается сразу, как при «уменьшить движение»
  // ?open=all — снимок всей страницы: разделы раскрыты, всё показано сразу
  var openAllQ = /[?&]open=all/.test(location.search);
  if (openAllQ) {
    // без переходов: иначе разделы раскрываются 0,6 с, и снимок или замер высоты попадает на середину раскрытия
    d.documentElement.classList.add('open-all');
    // фоновый Chrome не снимает прокрученную страницу: ?open=all&y=5000 сдвигает её вверх на 5000 px (так работает shot-full.sh),
    // а полную высоту страница сообщает атрибутом data-kp-h
    var shiftY = +((/[?&]y=(\d+)/.exec(location.search) || [])[1] || 0);
    if (shiftY) {
      d.documentElement.style.overflow = 'hidden'; d.body.style.marginTop = -shiftY + 'px';
      var topBar = d.querySelector('.top'); if (topBar) topBar.style.position = 'static'; // иначе шапка прилипнет поверх каждого куска
    }
    // высота меняется, пока дорисовываются блоки, графики и шрифты: пишем её заново при каждом изменении.
    // В рамке (узкий снимок shot.sh) высоту получает и родительская страница
    var reportH = function () {
      var hh = String(d.documentElement.scrollHeight + shiftY);
      if (d.documentElement.getAttribute('data-kp-h') === hh) return;
      d.documentElement.setAttribute('data-kp-h', hh);
      if (window.parent !== window) try { parent.postMessage('kp-h:' + hh, '*'); } catch (e) {}
    };
    addEventListener('load', function () {
      var settle = function () { requestAnimationFrame(function () { requestAnimationFrame(reportH); }); };
      if (d.fonts && d.fonts.ready) d.fonts.ready.then(settle, settle); else settle();
      [400, 1500, 3000, 6000].forEach(function (t) { setTimeout(reportH, t); });
      if (window.ResizeObserver) new ResizeObserver(reportH).observe(d.body);
    });
  }
  var reduce = (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) || /[?&]og=1/.test(location.search) || openAllQ;
  var hasIO = 'IntersectionObserver' in window;
  // данные из kp-data и атрибутов вставляются в страницу только как текст
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }).replace(/&amp;nbsp;/g, '&nbsp;'); };
  var safeCss = function (v) { return String(v == null ? '' : v).replace(/[^#\w(),.%\s-]/g, ''); };
  // подписи интерфейса на языке страницы; свои можно задать в kp-data: "labels": { "total": "…" }
  var EN = /^en/i.test(d.documentElement.lang || '');
  var L = EN ? { more: 'Details', less: 'Collapse', openAll: 'Expand all sections', closeAll: 'Collapse all sections', total: 'Total', of: 'of', pkg: 'Total for all directions',
                 range: 'Range', apart: 'separately', does: 'What I do', gets: 'What you get', discount: 'Package discount', footPkg: 'Total for all specifications, package discount applied', footAll: 'Total for all specifications', footSel: 'Total for selected specifications: ' }
             : { more: 'Подробнее', less: 'Свернуть', openAll: 'Развернуть все разделы', closeAll: 'Свернуть все разделы', total: 'Итого', of: 'из', pkg: 'Итого за все направления',
                 range: 'Вилка', apart: 'по отдельности', does: 'Что делаю', gets: 'Что получаете', discount: 'Скидка за пакет', footPkg: 'Итого по всем спецификациям, со скидкой за пакет', footAll: 'Итого по всем спецификациям', footSel: 'Итого по выбранным спецификациям: ' };
  var $$ = function (sel, root) { return [].slice.call((root || d).querySelectorAll(sel)); };

  /* ── 1. Появление блоков ─────────────────────────────────────────────── */
  if (hasIO && !reduce) {
    var revealEls = $$('[data-r]');
    d.documentElement.classList.add('reveal-on');
    var rio = new IntersectionObserver(function (es) {
      es.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('in'); rio.unobserve(en.target); } });
    }, { rootMargin: '0px 0px -8% 0px' });
    revealEls.forEach(function (e) { rio.observe(e); });
    // страховка: если события не пришли, через 4 с показываем всё, что уже на экране или выше
    setTimeout(function () { revealEls.forEach(function (e) { if (e.getBoundingClientRect().top < innerHeight) e.classList.add('in'); }); }, 4000);
  }

  /* ── 2. Сворачиваемые разделы ────────────────────────────────────────── */
  var folds = $$('[data-fold]');
  function label(btn, open) {
    var l = btn.querySelector('[data-l]');
    if (l) l.textContent = open ? (btn.getAttribute('data-close') || L.less) : (btn.getAttribute('data-open') || L.more);
  }
  function isOpen(sec) { var b = sec.querySelector('.fold-body'); return !!b && b.classList.contains('open'); }
  function setFold(sec, open, back) {
    var body = sec.querySelector('.fold-body');
    if (!body || body.classList.contains('open') === open) return;
    clearTimeout(body._t);
    if (open) {
      body.classList.add('open');
      body.removeAttribute('inert');
      // содержимое выпускаем за границы только когда высота докрутилась, иначе оно наползает на следующие разделы
      var settle = function () { if (body.classList.contains('open')) body.classList.add('settled'); body.removeEventListener('transitionend', onEnd); };
      var onEnd = function (e) { if (e.target === body && e.propertyName === 'grid-template-rows') settle(); };
      body.addEventListener('transitionend', onEnd);
      body._t = setTimeout(settle, reduce || d.documentElement.classList.contains('og') ? 0 : 1200);
      sec.dispatchEvent(new CustomEvent('kp:open', { bubbles: true }));
    } else {
      if (back && sec.getBoundingClientRect().top < 0) sec.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
      body.classList.remove('settled', 'open');
      body.setAttribute('inert', '');
    }
    $$('[data-fold-btn]', sec).forEach(function (b) { b.setAttribute('aria-expanded', String(open)); label(b, open); });
    syncAll();
  }
  function syncAll() {
    var all = folds.length && folds.every(isOpen);
    $$('[data-fold-all]').forEach(function (b) {
      b.setAttribute('aria-expanded', String(all));
      var l = b.querySelector('[data-l]');
      if (l) l.textContent = all ? (b.getAttribute('data-close') || L.closeAll) : (b.getAttribute('data-open') || L.openAll);
    });
  }
  folds.forEach(function (sec, i) {
    var body = sec.querySelector('.fold-body');
    if (!body) return;
    if (!body.id) body.id = (sec.id || 'fold' + i) + '-body';
    var open = openAllQ || body.hasAttribute('data-open');
    if (open) body.classList.add('open', 'settled'); else body.setAttribute('inert', '');
    $$('[data-fold-btn]', sec).forEach(function (b) {
      b.setAttribute('aria-controls', body.id);
      b.setAttribute('aria-expanded', String(open));
      label(b, open);
      b.addEventListener('click', function () { setFold(sec, !isOpen(sec)); });
    });
    $$('[data-fold-close]', sec).forEach(function (b) { b.addEventListener('click', function () { setFold(sec, false, true); }); });
  });
  $$('[data-fold-all]').forEach(function (b) {
    b.addEventListener('click', function () { var all = folds.every(isOpen); folds.forEach(function (s) { setFold(s, !all); }); });
  });
  syncAll();
  // печать: раскрываем все разделы и показываем то, что ждало прокрутки
  addEventListener('beforeprint', function () {
    folds.forEach(function (s) { setFold(s, true); var b = s.querySelector('.fold-body'); if (b) b.classList.add('settled'); });
    $$('[data-r]').forEach(function (e) { e.classList.add('in'); });
    $$('[data-words] .w').forEach(function (w) { w.classList.add('on'); });
  });
  // ссылка на раздел или на элемент внутри свёрнутого раздела сначала его раскрывает
  function openFor(id) {
    var t = id && d.getElementById(id);
    if (!t) return;
    var sec = t.hasAttribute('data-fold') ? t : t.closest('[data-fold]');
    if (sec) setFold(sec, true);
  }
  d.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href^="#"]');
    if (a && a.getAttribute('href').length > 1) openFor(decodeURIComponent(a.getAttribute('href').slice(1)));
  });
  if (location.hash.length > 1) {
    var h = decodeURIComponent(location.hash.slice(1));
    openFor(h);
    setTimeout(function () { var t = d.getElementById(h); if (t) t.scrollIntoView({ behavior: 'instant', block: 'start' }); }, 120);
  }

  /* ── 3. «Как работаю» в карточках ───────────────────────────────────── */
  $$('[data-more-btn]').forEach(function (b) {
    var box = b.closest('.case') || b.parentElement;
    var more = box && box.querySelector('.more');
    if (!more) return;
    b.setAttribute('aria-expanded', 'false');
    b.addEventListener('click', function () {
      var open = !more.classList.contains('open');
      more.classList.toggle('open', open);
      b.setAttribute('aria-expanded', String(open));
      label(b, open);
    });
    label(b, false);
  });

  /* ── 4. Тезис: слова проявляются по очереди ─────────────────────────── */
  $$('[data-words]').forEach(function (box) {
    box.innerHTML = box.textContent.trim().split(/\s+/).map(function (w) { return '<span class="w">' + w + '</span>'; }).join(' ');
    var ws = $$('.w', box), raf = 0;
    var upd = function () {
      raf = 0;
      var line = innerHeight * 0.72;
      ws.forEach(function (w) { if (!w.classList.contains('on') && w.getBoundingClientRect().top < line) w.classList.add('on'); });
    };
    if (reduce || !hasIO) { ws.forEach(function (w) { w.classList.add('on'); }); return; }
    addEventListener('scroll', function () { if (!raf) raf = requestAnimationFrame(upd); }, { passive: true });
    addEventListener('resize', upd);
    upd();
  });

  /* ── 5. Меню: подсветка раздела на экране ───────────────────────────── */
  var links = $$('.nav a[href^="#"]');
  if (hasIO && links.length) {
    var nio = new IntersectionObserver(function (es) {
      es.forEach(function (en) {
        if (!en.isIntersecting) return;
        var key = en.target.getAttribute('data-nav');
        links.forEach(function (a) { a.setAttribute('aria-current', key && a.getAttribute('href') === '#' + key ? 'true' : 'false'); });
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    $$('[data-nav]').forEach(function (s) { nio.observe(s); });
  }

  /* ── 6. Стоимость: калькулятор, график платежей, спецификации ───────── */
  var dataEl = d.getElementById('kp-data');
  if (!dataEl) return;
  var K;
  try { K = JSON.parse(dataEl.textContent); } catch (err) { console.error('kp-data: неверный JSON', err); return; }
  if (K.labels) Object.keys(K.labels).forEach(function (k) { L[k] = String(K.labels[k]); });
  var scale = K.scale || 1000, cur = K.currency || (EN ? '$' : '₽'), NB = '\u00a0';
  // unit — подпись сумм в тысячах: «560 тыс ₽». На английской странице без unit суммы пишутся полностью: «$560,000»
  var unit = (K.unit != null ? String(K.unit) : (EN ? '' : 'тыс ' + cur)).replace(/ /g, NB);
  var dirs = K.directions || [], stages = K.stages || [];
  var sel = {}; dirs.forEach(function (x) { sel[x.id] = x.selected !== false; });

  var group = function (v) { return String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g, EN ? ',' : NB); };
  // «28 000 ₽» по-русски, «$28,000» по-английски; знак перед числом — для $, €, £, ¥ или "currencyBefore": true
  var curBefore = K.currencyBefore != null ? !!K.currencyBefore : (EN && /^[$€£¥]$/.test(cur));
  var fmtMoney = function (v) { return curBefore ? cur + group(v) : group(v) + NB + cur; };
  var fmtUnit = function (v) { return unit ? group(v) + NB + unit : fmtMoney(v * scale); };
  var fmtRange = function (a, b) { return unit ? a + '–' + b + NB + unit : fmtMoney(a * scale) + '–' + fmtMoney(b * scale); };
  // число в миллионах без лишних нулей: 1250 тыс → «1,25»
  var mln = function (v) { var n = String(Math.round(v * scale / 1e4) / 100); return EN ? n : n.replace('.', ','); };
  var fmtShort = function (v) { return v * scale < 1e6 ? fmtUnit(v) : EN ? (curBefore ? cur + mln(v) + 'M' : mln(v) + 'M' + NB + cur) : mln(v) + NB + 'млн' + NB + cur; };
  var dirSum = function (id) { return stages.filter(function (s) { return s.dir === id; }).reduce(function (a, s) { return a + s.pays.reduce(function (b, p) { return b + p.v; }, 0); }, 0); };
  var baseAll = dirs.reduce(function (a, x) { return a + dirSum(x.id); }, 0);
  // пакет: "package": {"total": 960} — цена со скидкой; без total (или total, равный сумме) — пакет без скидки:
  // подпись пакета остаётся, а зачёркнутой цены «по отдельности» и плашки скидки нет
  var pkgTotal = K.package ? (+K.package.total || baseAll) : 0;
  var pkgFixed = !!(K.package && K.package.fixed); // пакет целиком: направления не снимаются
  if (pkgFixed) dirs.forEach(function (x) { sel[x.id] = true; });
  var pkgOn = function () { return !!pkgTotal && dirs.every(function (x) { return sel[x.id]; }); };
  var pkgDisc = function () { return pkgOn() && pkgTotal < baseAll; };

  // скидка за пакет делится пропорционально по всем платежам; округление методом наибольшего остатка,
  // поэтому сумма платежей всегда ровно равна цене пакета
  var pkgMap = null;
  function pkgPays() {
    if (pkgMap) return pkgMap;
    var all = [];
    stages.forEach(function (s) { s.pays.forEach(function (p, i) { all.push({ id: s.code + ':' + i, x: p.v * pkgTotal / baseAll }); }); });
    var fl = all.map(function (a) { return Math.floor(a.x); });
    var rest = pkgTotal - fl.reduce(function (a, b) { return a + b; }, 0);
    all.map(function (a, i) { return i; })
      .sort(function (i, j) { return (all[j].x - fl[j]) - (all[i].x - fl[i]); })
      .forEach(function (i) { if (rest > 0) { fl[i]++; rest--; } });
    pkgMap = {}; all.forEach(function (a, i) { pkgMap[a.id] = fl[i]; });
    return pkgMap;
  }
  var payV = function (s, p, i) { return pkgOn() ? pkgPays()[s.code + ':' + i] : p.v; };
  // цвет направления: hex или слово палитры (accent, ink, light…) — слово берёт текущее значение из палитры страницы
  var PAL = { accent: '--accent', 'accent-d': '--accent-d', 'accent-dd': '--accent-dd', light: '--accent-ll', mint: '--accent-ll', glow: '--glow', ink: '--ink', dark: '--dark', soft: '--soft2', line: '--line' };
  var pal = function (c) { if (!PAL[c]) return safeCss(c); return safeCss(getComputedStyle(d.documentElement).getPropertyValue(PAL[c]).trim()) || 'var(' + PAL[c] + ')'; };
  var colorOf = function (id) { var x = dirs.filter(function (y) { return y.id === id; })[0]; return pal(x && x.color) || 'var(--accent)'; };
  // светлый цвет направления не читается на белом: для текста берём тёмный акцент
  var light = function (c) { var m = /^#?([0-9a-f]{6})$/i.exec(c || ''); if (!m) return false; var n = parseInt(m[1], 16), r = (n >> 16) / 255, g = (n >> 8 & 255) / 255, b = (n & 255) / 255; return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.42; };
  var textOf = function (id) { var x = dirs.filter(function (y) { return y.id === id; })[0] || {}; return safeCss(x.textColor) || (light(pal(x.color)) ? 'var(--accent-d)' : colorOf(id)); };

  var elDirs = d.querySelector('[data-kp="dirs"]'), elTotal = d.querySelector('[data-kp="total"]');
  var elLbl = d.querySelector('[data-kp="total-label"]'), elHint = d.querySelector('[data-kp="total-hint"]');
  var elDisc = d.querySelector('[data-kp="disc"]'), elMonths = d.querySelector('[data-kp="months"]');
  var elSpecs = d.querySelector('[data-kp="specs"]'), elFoot = d.querySelector('[data-kp="spec-foot"]');
  var shown = null, tw = 0;

  function tweenTo(v) {
    if (!elTotal) return;
    var from = shown == null ? v : shown; shown = v;
    cancelAnimationFrame(tw);
    if (reduce || from === v || d.hidden) { elTotal.textContent = fmtMoney(v); return; }
    var t0 = performance.now();
    var step = function (now) {
      var k = Math.min(1, (now - t0) / 700), e = 1 - Math.pow(1 - k, 4);
      elTotal.textContent = fmtMoney(Math.round((from + (v - from) * e) / scale) * scale);
      if (k < 1) tw = requestAnimationFrame(step); else elTotal.textContent = fmtMoney(v);
    };
    tw = requestAnimationFrame(step);
  }

  function render() {
    var onDirs = dirs.filter(function (x) { return sel[x.id]; });
    var pkg = pkgOn(), disc = pkgDisc();
    var total = pkg ? pkgTotal : onDirs.reduce(function (a, x) { return a + dirSum(x.id); }, 0);
    tweenTo(total * scale);
    if (elLbl) elLbl.textContent = pkg ? (K.package.label || L.pkg) : L.total + ', ' + onDirs.length + ' ' + L.of + ' ' + dirs.length;
    if (elDisc) {
      elDisc.hidden = !disc;
      // сумма скидки считается из данных, чтобы подпись не расходилась с цифрами; data-keep оставляет свой текст
      if (disc && !elDisc.hasAttribute('data-keep')) elDisc.textContent = L.discount + ' −' + fmtMoney((baseAll - pkgTotal) * scale);
    }
    if (elHint) {
      if (disc) elHint.innerHTML = '<s>' + esc(fmtMoney(baseAll * scale)) + '</s> ' + esc(L.apart);
      else {
        var lo = onDirs.reduce(function (a, x) { return a + ((x.range || [])[0] || 0); }, 0);
        var hi = onDirs.reduce(function (a, x) { return a + ((x.range || [])[1] || 0); }, 0);
        elHint.textContent = lo && hi ? L.range + ' ' + fmtRange(lo, hi) : '';
      }
    }
    if (elDirs) $$('.dir', elDirs).forEach(function (b) {
      var on = !!sel[b.getAttribute('data-id')];
      if (!pkgFixed) b.setAttribute('aria-pressed', String(on));
      b.querySelector('.box').style.background = on ? colorOf(b.getAttribute('data-id')) : 'transparent';
    });
    if (elMonths && window.KPCharts) {
      KPCharts.months(elMonths, {
        labels: K.months || [],
        unit: unit || ((EN ? 'thousand ' : 'тыс ') + cur),
        series: dirs.map(function (x) {
          var vals = (K.months || []).map(function (_, mi) {
            if (!sel[x.id]) return 0;
            return stages.filter(function (s) { return s.dir === x.id; }).reduce(function (a, s) {
              return a + s.pays.reduce(function (b, p, i) { return b + (p.m === mi ? payV(s, p, i) : 0); }, 0);
            }, 0);
          });
          return { name: x.name, color: colorOf(x.id), values: vals };
        })
      });
    }
    if (elSpecs) $$('.spec', elSpecs).forEach(function (row) {
      var s = stages.filter(function (y) { return y.code === row.getAttribute('data-code'); })[0];
      if (!s) return;
      var on = !!sel[s.dir], sum = 0;
      row.classList.toggle('off', !on);
      $$('.pay', row).forEach(function (chip, i) {
        var v = on ? payV(s, s.pays[i], i) : s.pays[i].v; sum += v;
        chip.querySelector('[data-v]').textContent = fmtUnit(v);
      });
      row.querySelector('[data-sum]').textContent = fmtUnit(sum);
    });
    if (elFoot) {
      var n = stages.filter(function (s) { return sel[s.dir]; }).length;
      elFoot.innerHTML = '<span>' + esc(disc ? L.footPkg : pkg ? L.footAll : L.footSel + n) + '</span><b class="num">' + esc(fmtMoney(total * scale)) + '</b>';
    }
  }

  // разметка калькулятора и спецификаций строится из данных, чтобы цифры жили в одном месте
  if (elDirs) {
    // фиксированный пакет ("package": {"fixed": true}): направления — список без переключателей, всё входит в цену
    var tagD = pkgFixed ? 'div' : 'button';
    elDirs.classList.toggle('fixed', pkgFixed);
    elDirs.innerHTML = dirs.map(function (x) {
      return '<' + tagD + (pkgFixed ? ' class="dir fixed"' : ' type="button" class="dir" aria-pressed="true"') + ' data-id="' + esc(x.id) + '"><span class="box"></span>' +
        '<span class="nm">' + esc(x.name) + (x.range ? '<small>' + esc(L.range + ' ' + fmtRange(x.range[0], x.range[1])) + '</small>' : '') + '</span>' +
        '<span class="sum">' + esc(fmtUnit(dirSum(x.id))) + '</span></' + tagD + '>';
    }).join('');
    if (!pkgFixed) $$('.dir', elDirs).forEach(function (b) {
      b.addEventListener('click', function () {
        var id = b.getAttribute('data-id'), next = !sel[id];
        if (!next && dirs.filter(function (x) { return sel[x.id]; }).length === 1) return; // хотя бы одно направление
        sel[id] = next; render();
      });
    });
  }
  if (elSpecs) {
    var mf = K.monthsFull || K.months || [];
    var li = function (arr, c) { return '<ul class="bullets" style="--c:' + c + '">' + (arr || []).map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul>'; };
    var pills = function (arr) { return '<div class="gets">' + (arr || []).map(function (t) { return '<span>' + esc(t) + '</span>'; }).join('') + '</div>'; };
    elSpecs.innerHTML = stages.map(function (s) {
      var c = colorOf(s.dir);
      return '<div class="spec" data-code="' + esc(s.code) + '">' +
        '<button type="button" aria-expanded="false">' +
          '<span class="ttl"><span class="code" style="color:' + textOf(s.dir) + '">' + esc(s.code) + '</span><span><b>' + esc(s.title) + '</b><small>' + esc(s.when || '') + '</small></span></span>' +
          // у платежа дата, если она задана ("date": "1 декабря"), иначе месяц из monthsFull
          '<span class="pays">' + s.pays.map(function (p) { return '<span class="pay"><b>' + esc(p.date || mf[p.m] || '') + '</b><span>' + esc(p.k) + '</span><i data-v></i></span>'; }).join('') + '</span>' +
          '<span class="end"><span class="price num" data-sum></span><span class="plus">+</span></span>' +
        '</button>' +
        '<div class="det"><div><div class="cols">' +
          '<div><h5>' + esc(L.does) + '</h5>' + li(s.does, c) + '</div>' +
          '<div><h5>' + esc(L.gets) + '</h5>' + pills(s.gets) + (s.note ? '<p class="note">' + esc(s.note) + '</p>' : '') + '</div>' +
        '</div></div></div></div>';
    }).join('');
    $$('.spec', elSpecs).forEach(function (row) {
      var btn = row.querySelector('button');
      btn.addEventListener('click', function () { var o = !row.classList.contains('open'); row.classList.toggle('open', o); btn.setAttribute('aria-expanded', String(o)); });
    });
  }
  render();

  // цифры в тексте страницы, привязанные к данным, чтобы цена менялась в одном месте:
  //   data-kp-v="dir:<id>" — сумма направления, "stage:<код>" — этапа, "package" — цена пакета, "all" — сумма без скидки
  //   data-fmt="short" — «1,25 млн ₽», data-fmt="mln" — только число в миллионах (для счётчика), без data-fmt — «560 тыс ₽»
  // текст в разметке остаётся запасным, если скрипт не загрузился; qa.py --fix приводит его к данным
  $$('[data-kp-v]').forEach(function (el) {
    var k = el.getAttribute('data-kp-v').split(':'), f = el.getAttribute('data-fmt'), v = 0;
    if (k[0] === 'dir') v = dirSum(k[1]);
    else if (k[0] === 'stage') stages.forEach(function (s) { if (s.code === k[1]) v = s.pays.reduce(function (a, p) { return a + p.v; }, 0); });
    else if (k[0] === 'package') v = pkgTotal;
    else if (k[0] === 'all') v = baseAll;
    if (!v) return;
    if (f === 'mln') {
      var n = mln(v);
      el.textContent = (el.getAttribute('data-pre') || '') + n + (el.getAttribute('data-suf') || '');
      if (el.hasAttribute('data-to')) { el.setAttribute('data-to', n.replace(',', '.')); el.setAttribute('data-dec', String((n.split(/[.,]/)[1] || '').length)); }
    } else el.textContent = f === 'short' ? fmtShort(v) : fmtUnit(v);
  });
  addEventListener('beforeprint', function () { if (shown != null && elTotal) { cancelAnimationFrame(tw); elTotal.textContent = fmtMoney(shown); } });
})();
