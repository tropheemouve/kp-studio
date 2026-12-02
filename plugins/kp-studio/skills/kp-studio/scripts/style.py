#!/usr/bin/env python3
"""kp-studio · стиль страницы КП · by Mindhalla

Использование:
  python3 style.py <папка-КП> <стиль>     поставить или сменить стиль готового КП
  python3 style.py <папка-КП>             показать, какой стиль стоит
  python3 style.py --list                 список стилей

Стили:
  studio     «Студия» — светящиеся карточки, тёмные полосы со свечением (по умолчанию)
  blueprint  «Чертёж» — миллиметровка, линии 1 px, моноширинные подписи, синька
  editorial  «Редакция» — антиква, узкая колонка, линейки, тёплые светлые полосы
  poster     «Плакат» — плотный гротеск, плоские поля фирменного цвета, прямые углы

Что делает с public/index.html:
  1. ставит <html data-kp-style="…">;
  2. меняет ссылку на шрифты Google Fonts на шрифты стиля;
  3. подключает assets/styles/<стиль>.css после assets/kp.css (для studio — убирает);
  4. копирует файл стиля из шаблонов в public/assets/styles/ и убирает оттуда файлы других стилей.
Текст, данные и палитра (блок kp-brand) не меняются. Только стандартная библиотека Python 3.
"""
import os
import re
import shutil
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
STYLES_SRC = os.path.join(HERE, "..", "templates", "assets", "styles")

FONT_ONEST = "https://fonts.googleapis.com/css2?family=Onest:wght@100..900&display=swap"
STYLES = {
    "studio": ("Студия", FONT_ONEST),
    "blueprint": ("Чертёж", "https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@300;400;500&family=IBM+Plex+Sans:ital,wght@0,300..700;1,400&display=swap"),
    "editorial": ("Редакция", "https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,400..800;1,400..800&family=Inter:wght@400..700&display=swap"),
    "poster": ("Плакат", FONT_ONEST),
}

FONT_LINK = re.compile(r'<link\b[^>]*href="https://fonts\.googleapis\.com/css2\?[^"]*"[^>]*>')
STYLE_LINK = re.compile(r'\s*<link\b[^>]*id="kp-style"[^>]*>')
KP_CSS = re.compile(r'<link\b[^>]*href="assets/kp\.css"[^>]*>')
HTML_TAG = re.compile(r'<html\b[^>]*>', re.I)


def page_path(kp):
    p = os.path.join(kp, "public", "index.html")
    if os.path.isfile(p):
        return p
    p = os.path.join(kp, "index.html")
    return p if os.path.isfile(p) else None


def current(src):
    m = HTML_TAG.search(src)
    s = re.search(r'data-kp-style="([a-z]+)"', m.group(0)) if m else None
    return s.group(1) if s else "studio"


def apply(kp, name):
    path = page_path(kp)
    if not path:
        raise SystemExit(f"Страницы КП в {kp} нет. Сначала создайте её: bash new-kp.sh <папка-КП> <шаблон>.")
    src = open(path, encoding="utf-8").read()
    m = HTML_TAG.search(src)
    if not m:
        raise SystemExit(f"В {path} нет тега <html>.")
    # 1. атрибут на <html>
    tag = re.sub(r'\s+data-kp-style="[^"]*"', "", m.group(0))
    tag = tag[:-1].rstrip() + f' data-kp-style="{name}">'
    src = src[:m.start()] + tag + src[m.end():]
    # 2. шрифты
    font = f'<link id="kp-font" href="{STYLES[name][1]}" rel="stylesheet">'
    if FONT_LINK.search(src):
        src = FONT_LINK.sub(lambda _: font, src, count=1)
    elif KP_CSS.search(src):
        src = KP_CSS.sub(lambda mm: font + "\n" + mm.group(0), src, count=1)
    # 3. файл стиля после kp.css
    src = STYLE_LINK.sub("", src)
    if name != "studio":
        link = f'<link id="kp-style" rel="stylesheet" href="assets/styles/{name}.css">'
        if KP_CSS.search(src):
            src = KP_CSS.sub(lambda mm: mm.group(0) + "\n" + link, src, count=1)
        else:
            src = src.replace("</head>", link + "\n</head>", 1)
    open(path, "w", encoding="utf-8").write(src)
    # 4. файлы стилей рядом со страницей
    dst = os.path.join(os.path.dirname(path), "assets", "styles")
    if os.path.isdir(dst):
        for f in os.listdir(dst):
            if f.endswith(".css") and f != f"{name}.css" and f[:-4] in STYLES:
                os.remove(os.path.join(dst, f))
    if name != "studio":
        os.makedirs(dst, exist_ok=True)
        shutil.copyfile(os.path.join(STYLES_SRC, f"{name}.css"), os.path.join(dst, f"{name}.css"))
    elif os.path.isdir(dst) and not os.listdir(dst):
        os.rmdir(dst)
    return path


def main():
    argv = sys.argv[1:]
    if not argv or argv[0] in ("-h", "--help"):
        print(__doc__)
        return 2
    if argv[0] == "--list":
        for k, (t, _) in STYLES.items():
            print(f"{k}\t{t}")
        return 0
    kp = argv[0]
    if len(argv) == 1:
        path = page_path(kp)
        if not path:
            print(f"Страницы КП в {kp} нет.")
            return 2
        name = current(open(path, encoding="utf-8").read())
        print(f"style={name}\t{STYLES.get(name, ('?',))[0]}")
        return 0
    name = argv[1].strip().lower()
    if name not in STYLES:
        print(f"Нет стиля «{name}». Есть: {', '.join(STYLES)}")
        return 2
    path = apply(kp, name)
    print(f"style={name}\t{STYLES[name][0]}")
    print(f"page={path}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
