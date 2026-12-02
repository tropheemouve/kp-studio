#!/usr/bin/env python3
"""Генерирует SVG-ассеты README kp-studio в <repo>/docs/readme/."""
import sys
from pathlib import Path

OUT = Path(sys.argv[1])
OUT.mkdir(parents=True, exist_ok=True)

SANS = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif"
MONO = "ui-monospace, SFMono-Regular, Menlo, Consolas, 'Liberation Mono', monospace"
SERIF = "Georgia, 'Times New Roman', serif"

INK = "#141714"
MUTE = "#5E6660"
LINE = "#E3E7E4"
ACC = "#2E7A5C"      # фирменный тон демо-КП
ACC_L = "#E6F2EC"
DARK = "#0D1411"
GLOW = "#8FE3B8"
BLUE = "#1F5FBF"
RED = "#E30613"


def head(w, h, title, desc):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}" '
            f'role="img" aria-labelledby="title desc">\n'
            f'<title id="title">{title}</title>\n<desc id="desc">{desc}</desc>\n')


# ---------------------------------------------------------------- hero
def hero():
    W, H = 1200, 480
    s = [head(W, H, "kp-studio: КП ссылкой, в цветах клиента",
              "Плагин Claude Code. По названию клиента и его сайту агент собирает коммерческое "
              "предложение одной веб-страницей в фирменных цветах клиента, считает оплату по этапам, "
              "проверяет и публикует на Firebase Hosting. Справа фасад из клеток и линза, под которой "
              "видны цвета клиента.")]
    s.append(f'''<defs>
  <linearGradient id="cell" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="#DCE1DD"/>
  </linearGradient>
  <linearGradient id="fadeX" x1="380" y1="0" x2="1200" y2="0" gradientUnits="userSpaceOnUse">
    <stop offset="0" stop-color="#fff" stop-opacity="0"/>
    <stop offset="0.42" stop-color="#fff" stop-opacity="1"/>
    <stop offset="1" stop-color="#fff" stop-opacity="1"/>
  </linearGradient>
  <linearGradient id="fadeY" x1="0" y1="0" x2="0" y2="480" gradientUnits="userSpaceOnUse">
    <stop offset="0" stop-color="#fff" stop-opacity="1"/>
    <stop offset="0.5" stop-color="#fff" stop-opacity="1"/>
    <stop offset="0.82" stop-color="#fff" stop-opacity="0"/>
  </linearGradient>
  <mask id="fx" maskUnits="userSpaceOnUse" x="0" y="0" width="1200" height="480">
    <rect width="1200" height="480" fill="url(#fadeX)"/>
  </mask>
  <mask id="fy" maskUnits="userSpaceOnUse" x="0" y="0" width="1200" height="480">
    <rect width="1200" height="480" fill="url(#fadeY)"/>
  </mask>
  <clipPath id="card"><rect width="1200" height="480" rx="24"/></clipPath>
  <clipPath id="lens"><circle cx="944" cy="168" r="112"/></clipPath>
</defs>
<rect width="1200" height="480" rx="24" fill="#FFFFFF"/>
<rect x="0.5" y="0.5" width="1199" height="479" rx="23.5" fill="none" stroke="{LINE}"/>
''')
    # фасад
    cells = []
    step, size = 58, 46
    x0, y0 = 392, -14
    for r in range(7):
        for c in range(14):
            x = x0 + c * step
            y = y0 + r * step
            cells.append(f'<rect x="{x}" y="{y}" width="{size}" height="{size}" rx="5" fill="url(#cell)" stroke="#FFFFFF" stroke-width="2"/>')
    s.append('<g clip-path="url(#card)"><g mask="url(#fy)"><g mask="url(#fx)">'
             '<g transform="skewY(-3) translate(0 30)">' + "".join(cells) + '</g></g></g></g>\n')
    # линза: тот же фасад, внутри тёмный слой с цветами клиента
    inner = [f'<rect x="820" y="40" width="260" height="260" fill="{DARK}"/>']
    hot = {(2, 9): ACC, (3, 10): RED, (4, 9): BLUE, (3, 8): ACC}
    for r in range(7):
        for c in range(14):
            x = x0 + c * step
            y = y0 + r * step
            col = hot.get((r, c))
            if col:
                inner.append(f'<rect x="{x}" y="{y}" width="{size}" height="{size}" rx="5" fill="{col}"/>'
                             f'<circle cx="{x+size/2}" cy="{y+size/2}" r="4" fill="{GLOW if col == ACC else "#FFFFFF"}"/>')
            else:
                inner.append(f'<rect x="{x}" y="{y}" width="{size}" height="{size}" rx="5" fill="none" stroke="{ACC}" stroke-opacity="0.55" stroke-width="1.5"/>')
    s.append('<g clip-path="url(#lens)"><g transform="skewY(-3) translate(0 30)">'
             + "".join(inner) + '</g></g>\n')
    s.append(f'<circle cx="944" cy="168" r="122" fill="none" stroke="{ACC}" stroke-opacity="0.16" stroke-width="16"/>\n'
             f'<circle cx="944" cy="168" r="112" fill="none" stroke="{DARK}" stroke-width="3"/>\n')
    # метка под линзой
    s.append(f'''<g transform="translate(828 300)">
  <rect width="250" height="38" rx="19" fill="{DARK}"/>
  <circle cx="22" cy="19" r="5" fill="{GLOW}"/>
  <text x="38" y="25.5" font-family="{SANS}" font-size="18" fill="#FFFFFF">Внутри: цвета клиента</text>
</g>
''')
    # текст
    s.append(f'''<g id="title-block">
  <text x="56" y="74" font-family="{SANS}" font-size="26" font-weight="700" fill="{INK}">kp-studio<tspan fill="{MUTE}" font-weight="400"> · by Mindhalla</tspan></text>
  <text x="56" y="108" font-family="{MONO}" font-size="18" fill="{MUTE}">Плагин для Claude Code</text>
  <text x="52" y="236" font-family="{SANS}" font-size="74" font-weight="500" letter-spacing="-2.5" fill="{INK}">КП ссылкой,</text>
  <text x="52" y="314" font-family="{SANS}" font-size="74" font-weight="500" letter-spacing="-2.5" fill="{ACC}">в цветах клиента.</text>
  <text font-family="{SANS}" font-size="22" fill="#2C322E">
    <tspan x="56" y="370">Называете клиента и его сайт. Агент пишет текст,</tspan>
    <tspan x="56" y="400">считает оплату по этапам, проверяет страницу</tspan>
    <tspan x="56" y="430">и публикует её на Firebase Hosting.</tspan>
  </text>
</g>
<text x="1144" y="430" text-anchor="end" font-family="{MONO}" font-size="18" fill="{MUTE}">v1.5.0 · 4 стиля · MIT</text>
</svg>
''')
    (OUT / "hero.svg").write_text("".join(s), encoding="utf-8")


# ---------------------------------------------------------------- mechanism
CONN = "#9AA49E"   # цвет соединителей


def arrow(x1, y1, x2, y2, color=CONN):
    """Прямая стрелка по горизонтали или вертикали; остриё ровно в (x2, y2)."""
    if y1 == y2:
        d = 1 if x2 > x1 else -1
        head = f"M{x2-9*d} {y2-6} L{x2} {y2} L{x2-9*d} {y2+6}"
    else:
        d = 1 if y2 > y1 else -1
        head = f"M{x2-6} {y2-9*d} L{x2} {y2} L{x2+6} {y2-9*d}"
    return (f'<path d="M{x1} {y1} L{x2} {y2}" stroke="{color}" stroke-width="2" fill="none"/>'
            f'<path d="{head}" stroke="{color}" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>')


def line(d, color=CONN):
    return f'<path d="{d}" stroke="{color}" stroke-width="2" fill="none" stroke-linejoin="round"/>'


def chip(x, y, w, text, mono=False, fill="#FFFFFF", stroke=LINE, color=INK, size=20):
    fam = MONO if mono else SANS
    return (f'<rect x="{x}" y="{y}" width="{w}" height="40" rx="20" fill="{fill}" stroke="{stroke}"/>'
            f'<text x="{x+20}" y="{y+27}" font-family="{fam}" font-size="{size}" fill="{color}">{text}</text>')


def mechanism():
    W, H = 1200, 640
    s = [head(W, H, "Как kp-studio подстраивает КП под клиента",
              "Две схемы. Цвета: brand.py находит фирменный цвет на сайте клиента (логотип в шапке, "
              "theme-color, CSS-переменные, кнопки и ссылки, снимок экрана) и строит палитру с проверкой "
              "контраста, приглушённую по умолчанию или яркую с ключом --mood vivid. Цифры: цены и платежи "
              "записаны в одном блоке данных, из него считаются калькулятор, скидка за пакет, график оплат, "
              "спецификации и цены в карточках и заголовках.")]
    s.append(f'<rect width="{W}" height="{H}" rx="24" fill="#F6F7F5"/>\n'
             f'<rect x="0.5" y="0.5" width="{W-1}" height="{H-1}" rx="23.5" fill="none" stroke="{LINE}"/>\n')
    # ---- панель 1: источники → brand.py → две палитры
    s.append(f'<text x="56" y="72" font-family="{SANS}" font-size="30" font-weight="600" fill="{INK}">Цвета — с сайта клиента</text>')
    srcs = ["логотип в шапке", "theme-color", "CSS-переменные", "кнопки и ссылки", "снимок экрана"]
    cx0, cw, bus1 = 56, 236, 324           # чипы и сборная шина
    cys = [104 + i * 48 + 20 for i in range(5)]   # центры чипов: 124 … 316, середина 220
    mid = cys[2]
    for t, cy in zip(srcs, cys):
        s.append(chip(cx0, cy - 20, cw, t, mono=(t == "theme-color")))
        s.append(line(f"M{cx0+cw} {cy} H{bus1}"))
    s.append(line(f"M{bus1} {cys[0]} V{cys[-1]}"))
    bx, bw, bh = 372, 176, 68
    s.append(arrow(bus1, mid, bx, mid))
    s.append(f'<rect x="{bx}" y="{mid-bh//2}" width="{bw}" height="{bh}" rx="14" fill="{DARK}"/>'
             f'<text x="{bx+bw//2}" y="{mid+8}" text-anchor="middle" font-family="{MONO}" font-size="22" fill="#FFFFFF">brand.py</text>')
    s.append(f'<text x="{bx+bw//2}" y="{mid+bh//2+30}" text-anchor="middle" font-family="{SANS}" font-size="18" fill="{MUTE}">проверка контраста</text>')
    bus2, px = 588, 632
    muted = ["#0F2A21", "#1E4D3C", ACC, "#9CC9B4", ACC_L]
    vivid = ["#3A0306", "#8E0A10", RED, "#F6A3A6", "#FDEBEC"]
    rows = ((mid - 56, "приглушённая", "по умолчанию", muted), (mid + 56, "яркая", "--mood vivid", vivid))
    s.append(line(f"M{bx+bw} {mid} H{bus2}"))
    s.append(line(f"M{bus2} {rows[0][0]} V{rows[1][0]}"))
    for (cy, name, sub, cols) in rows:
        s.append(arrow(bus2, cy, px, cy))
        s.append(f'<text x="{px}" y="{cy-40}" font-family="{SANS}" font-size="22" font-weight="600" fill="{INK}">{name}'
                 f'<tspan dx="12" font-family="{MONO if sub.startswith("--") else SANS}" font-size="18" font-weight="400" fill="{MUTE}">{sub}</tspan></text>')
        for i, c in enumerate(cols):
            s.append(f'<rect x="{px+i*104}" y="{cy-24}" width="96" height="48" rx="10" fill="{c}" stroke="#00000014"/>')
    # разделитель
    s.append(f'<path d="M56 376 H1144" stroke="{LINE}" stroke-width="2"/>')
    # ---- панель 2: #kp-data → всё, что из него считается
    s.append(f'<text x="56" y="436" font-family="{SANS}" font-size="30" font-weight="600" fill="{INK}">Цифры — в одном месте</text>')
    c2 = 528
    s.append(f'<rect x="56" y="{c2-56}" width="268" height="112" rx="16" fill="{DARK}"/>'
             f'<text x="84" y="{c2-8}" font-family="{MONO}" font-size="22" fill="{GLOW}">#kp-data</text>'
             f'<text x="84" y="{c2+28}" font-family="{SANS}" font-size="20" fill="#FFFFFF">цены и платежи</text>')
    gx, gy, gw, gh = 372, c2 - 68, 772, 136
    s.append(arrow(324, c2, gx, c2))
    s.append(f'<rect x="{gx}" y="{gy}" width="{gw}" height="{gh}" rx="20" fill="#FFFFFF" stroke="{LINE}" stroke-width="1.5"/>')
    rows2 = [[("калькулятор", 170), ("скидка за пакет", 202), ("график оплат", 170)],
             [("спецификации", 180), ("цены в карточках и заголовках", 330)]]
    for r, row in enumerate(rows2):
        x = gx + 20
        y = gy + 20 + r * 56
        for t, w in row:
            s.append(chip(x, y, w, t, fill="#F4F6F4"))
            x += w + 12
    s.append('</svg>\n')
    (OUT / "mechanism.svg").write_text("".join(s), encoding="utf-8")


# ---------------------------------------------------------------- workflow
def workflow():
    W, H = 1200, 556
    steps = [
        ("01", "Клиент и сайт", ["«Сделай КП для…»", "и адрес сайта"], "Вы"),
        ("02", "Исследование", ["открытые сведения", "и палитра с сайта"], "агент"),
        ("03", "Вопросы", ["направления, сроки,", "этапы и цены"], "Вы отвечаете"),
        ("04", "Страница", ["пресет, стиль, текст,", "схемы, оплата по этапам"], "агент"),
        ("05", "Проверка", ["qa.py и снимки", "всей страницы и телефона"], "агент"),
        ("06", "Ссылка", ["Firebase Hosting", "после Вашего «да»"], "Вы решаете"),
    ]
    s = [head(W, H, "Как работает kp-studio: шесть шагов от клиента до ссылки",
              "01 Клиент и сайт: Вы пишете задачу и адрес сайта. 02 Исследование: агент собирает открытые "
              "сведения и палитру с сайта. 03 Вопросы: направления, сроки, этапы и цены, отвечаете Вы. "
              "04 Страница: пресет, стиль, текст, схемы, оплата по этапам. 05 Проверка: qa.py и снимки всей "
              "страницы и телефона. 06 Ссылка: публикация на Firebase Hosting после Вашего «да».")]
    s.append(f'<rect width="{W}" height="{H}" rx="24" fill="#FFFFFF"/>\n'
             f'<rect x="0.5" y="0.5" width="{W-1}" height="{H-1}" rx="23.5" fill="none" stroke="{LINE}"/>\n')
    cw, ch, gap = 340, 176, 52
    xs = [56, 56 + cw + gap, 56 + 2 * (cw + gap)]
    ys = [56, 56 + ch + 92]
    for i, (n, t, sub, who) in enumerate(steps):
        x = xs[i % 3]
        y = ys[i // 3]
        human = who != "агент"
        last = i == 5
        fill = DARK if last else ("#FFFFFF" if human else "#F4F6F4")
        stroke = DARK if last else (ACC if human else LINE)
        tc = "#FFFFFF" if last else INK
        sc = "#C9D3CD" if last else MUTE
        s.append(f'<g transform="translate({x} {y})">'
                 f'<rect width="{cw}" height="{ch}" rx="18" fill="{fill}" stroke="{stroke}" stroke-width="{2 if human else 1.5}"/>'
                 f'<text x="24" y="44" font-family="{MONO}" font-size="20" fill="{GLOW if last else ACC}">{n}</text>'
                 f'<text x="24" y="86" font-family="{SANS}" font-size="28" font-weight="600" fill="{tc}">{t}</text>'
                 f'<text font-family="{SANS}" font-size="20" fill="{sc}"><tspan x="24" y="122">{sub[0]}</tspan><tspan x="24" y="150">{sub[1]}</tspan></text>')
        pw = 20 + len(who) * 10.5
        pc = GLOW if last else (ACC if human else "#C3CBC6")
        s.append(f'<rect x="{cw-24-pw}" y="22" width="{pw}" height="30" rx="15" fill="none" stroke="{pc}" stroke-width="1.5"/>'
                 f'<text x="{cw-24-pw/2}" y="43" text-anchor="middle" font-family="{SANS}" font-size="18" fill="{pc if not human or last else ACC}">{who}</text></g>')
    # стрелки внутри ряда: от кромки карточки до кромки следующей
    for row in range(2):
        y = ys[row] + ch // 2
        for c in range(2):
            s.append(arrow(xs[c] + cw, y, xs[c + 1], y))
    # переход 03 -> 04: вниз, влево по середине промежутка, вниз
    ym = (ys[0] + ch + ys[1]) // 2
    s.append(line(f"M{xs[2]+cw//2} {ys[0]+ch} V{ym} H{xs[0]+cw//2} V{ys[1]-12}"))
    s.append(arrow(xs[0] + cw // 2, ys[1] - 12, xs[0] + cw // 2, ys[1]))
    s.append('</svg>\n')
    (OUT / "workflow.svg").write_text("".join(s), encoding="utf-8")


# ---------------------------------------------------------------- styles header
def styles():
    W, H = 1200, 300
    s = [head(W, H, "Четыре стиля страницы",
              "Студия: светящиеся карточки, для IT, digital и маркетинга. Чертёж: миллиметровая сетка и "
              "линии 1 px, для инженерии, строительства и производства. Редакция: антиква и двойные линейки, "
              "для консалтинга, юристов и финансов. Плакат: плоские поля фирменного цвета, для брендов с "
              "сильным цветом, ритейла и событий.")]
    s.append(f'''<defs>
  <linearGradient id="lit" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#3E7FE0"/><stop offset="1" stop-color="#0C2B66"/>
  </linearGradient>
  <pattern id="mm" width="12" height="12" patternUnits="userSpaceOnUse">
    <path d="M12 0 H0 V12" fill="none" stroke="#C9D6EA" stroke-width="1"/>
  </pattern>
  <clipPath id="c1"><rect x="0" y="0" width="264" height="252" rx="18"/></clipPath>
</defs>
<rect width="{W}" height="{H}" rx="24" fill="#F6F7F5"/>
<rect x="0.5" y="0.5" width="1199" height="299" rx="23.5" fill="none" stroke="{LINE}"/>
''')
    cards = [
        ("studio", "Студия", ["IT, digital,", "маркетинг"]),
        ("blueprint", "Чертёж", ["инженерия, стройка,", "производство"]),
        ("editorial", "Редакция", ["консалтинг, юристы,", "финансы"]),
        ("poster", "Плакат", ["сильный цвет, ритейл,", "события"]),
    ]
    for i, (key, name, who) in enumerate(cards):
        x = 32 + i * 288
        y = 24
        g = [f'<g transform="translate({x} {y})">']
        if key == "studio":
            g.append(f'<rect width="264" height="252" rx="18" fill="#FFFFFF" stroke="{LINE}"/>'
                     f'<rect x="20" y="20" width="224" height="108" rx="16" fill="url(#lit)"/>'
                     f'<text x="40" y="104" font-family="{SANS}" font-size="64" font-weight="300" fill="#FFFFFF" letter-spacing="-2">Аа</text>'
                     f'<circle cx="218" cy="46" r="8" fill="#9EC3FF"/>')
            tcol, scol, fam, w = INK, MUTE, SANS, 600
        elif key == "blueprint":
            g.append(f'<rect width="264" height="252" rx="4" fill="#FFFFFF" stroke="#9FB4D6"/>'
                     f'<rect x="1" y="1" width="262" height="140" fill="url(#mm)"/>'
                     f'<text x="24" y="100" font-family="{SANS}" font-size="64" font-weight="500" fill="{INK}" letter-spacing="-1">Аа</text>'
                     f'<path d="M24 118 H130 M24 112 V124 M130 112 V124" stroke="{BLUE}" stroke-width="1.5"/>'
                     f'<text x="244" y="40" text-anchor="end" font-family="{MONO}" font-size="18" fill="{BLUE}">лист 02</text>'
                     f'<path d="M0 141 H264" stroke="#9FB4D6"/>')
            tcol, scol, fam, w = INK, MUTE, MONO, 600
        elif key == "editorial":
            g.append(f'<rect width="264" height="252" rx="6" fill="#FBF6EE" stroke="#E7DCCB"/>'
                     f'<text x="24" y="58" font-family="{SERIF}" font-size="30" fill="{BLUE}">02</text>'
                     f'<text x="24" y="118" font-family="{SERIF}" font-size="64" font-style="italic" fill="{INK}">Аа</text>'
                     f'<path d="M24 134 H240 M24 139 H240" stroke="{INK}" stroke-width="1"/>')
            tcol, scol, fam, w = INK, "#6E6352", SERIF, 400
        else:
            g.append(f'<rect width="264" height="252" fill="{BLUE}"/>'
                     f'<rect x="0" y="150" width="264" height="102" fill="#111111"/>'
                     f'<text x="22" y="112" font-family="{SANS}" font-size="72" font-weight="800" fill="#FFFFFF" letter-spacing="-2">Аа</text>')
            tcol, scol, fam, w = "#FFFFFF", "#D7D7D7", SANS, 800
        ty = 182 if key != "poster" else 186
        g.append(f'<text x="24" y="{ty}" font-family="{fam}" font-size="26" font-weight="{w}" fill="{tcol}">{name}</text>'
                 f'<text font-family="{SANS}" font-size="18" fill="{scol}"><tspan x="24" y="{ty+28}">{who[0]}</tspan><tspan x="24" y="{ty+52}">{who[1]}</tspan></text>')
        g.append('</g>')
        s.append("".join(g) + "\n")
    s.append('</svg>\n')
    (OUT / "styles.svg").write_text("".join(s), encoding="utf-8")


hero()
mechanism()
workflow()
styles()
print("ok", sorted(p.name for p in OUT.iterdir()))
