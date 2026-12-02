#!/usr/bin/env python3
"""kp-studio · КП одним файлом и PDF, без публикации · by Mindhalla

Использование:
  python3 standalone.py <папка-КП> [--name <имя>] [--no-pdf] [--skip-qa]

Запасной путь, когда публикация на Firebase не получается: нет аккаунта Google, Google не открывается
из сети человека, сеть закрыта. Из <папка-КП>/public/ собирается:
  out/<имя>.html — одна самостоятельная страница: стили, скрипты, файл стиля и картинки вшиты внутрь,
                   открывается двойным щелчком, работает без сайта: свёрнутые разделы, калькулятор, схемы;
  out/<имя>.pdf  — то же для печати, все разделы раскрыты (нужен Google Chrome или Chromium).
<имя> по умолчанию — имя папки КП.

Шрифты Google Fonts вшиваются, если есть сеть; без сети остаётся ссылка, и без интернета у читателя
страница покажется системным шрифтом.
Перед сборкой запускается qa.py, как перед публикацией: демо-данные и [НУЖНО: …] файлом тоже не отдаём.
--skip-qa — только по прямой просьбе человека. --no-pdf — без PDF.
Файлы пишутся только в <папка-КП>/out/; public/ не меняется. Только стандартная библиотека Python 3.
"""
import base64
import os
import re
import shutil
import subprocess
import sys
import tempfile
import urllib.request
from pathlib import Path

HERE = Path(__file__).resolve().parent
MIME = {".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".gif": "image/gif", ".webp": "image/webp",
        ".svg": "image/svg+xml", ".avif": "image/avif", ".ico": "image/x-icon",
        ".woff2": "font/woff2", ".woff": "font/woff", ".ttf": "font/ttf", ".otf": "font/otf"}
IMG_EXT = r"png|jpe?g|gif|webp|svg|avif|ico"
# браузер, которому Google Fonts отдаёт woff2
UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36"
SUBSETS = {"cyrillic", "cyrillic-ext", "latin", "latin-ext"}  # остальные наборы знаков КП не нужны
CHROMES = ["/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/Applications/Chromium.app/Contents/MacOS/Chromium",
           shutil.which("google-chrome"), shutil.which("google-chrome-stable"), shutil.which("chromium"),
           shutil.which("chromium-browser"), "/c/Program Files/Google/Chrome/Application/chrome.exe",
           "C:/Program Files/Google/Chrome/Application/chrome.exe"]
warns = []


def fetch(url):
    """Скачать файл: сначала Python, потом curl (на macOS у Python бывает не настроена проверка сертификатов)."""
    try:
        req = urllib.request.Request(url, headers={"User-Agent": UA})
        with urllib.request.urlopen(req, timeout=8) as r:
            return r.read()
    except Exception:  # noqa: BLE001
        pass
    if shutil.which("curl"):
        r = subprocess.run(["curl", "-sfL", "--connect-timeout", "5", "-m", "15", "-A", UA, url], capture_output=True)
        if r.returncode == 0 and r.stdout:
            return r.stdout
    return None


def data_uri(path):
    return "data:%s;base64,%s" % (MIME[path.suffix.lower()], base64.b64encode(path.read_bytes()).decode("ascii"))


def local(ref, base, root):
    """Локальный файл под public/ по относительной ссылке или None."""
    ref = ref.strip()
    if not ref or re.match(r"^(?:[a-z][a-z0-9+.-]*:|//|#)", ref, re.I):
        return None
    p = (base / ref.split("#")[0].split("?")[0]).resolve()
    try:
        p.relative_to(root)
    except ValueError:
        return None
    return p if p.is_file() else None


def inline_urls(css, base, root):
    """url(...) внутри CSS: картинки и шрифты рядом со страницей — внутрь."""
    def sub(m):
        p = local(m.group(2), base, root)
        if p and p.suffix.lower() in MIME:
            return "url(%s)" % data_uri(p)
        if not re.match(r"^\s*(?:data:|https?:|#)", m.group(2)):
            warns.append("в стилях ссылка на файл, которого нет: " + m.group(2))
        return m.group(0)
    return re.sub(r"url\(\s*(['\"]?)([^'\")]+)\1\s*\)", sub, css)


def google_fonts(href):
    """CSS Google Fonts с woff2 внутри или None, если сети нет."""
    css = fetch(href)
    if not css:
        return None
    css = css.decode("utf-8", "replace")
    out = []
    for m in re.finditer(r"(?:/\*\s*([\w-]+)\s*\*/\s*)?(@font-face\s*\{[^}]*\})", css):
        if m.group(1) and m.group(1) not in SUBSETS:
            continue
        block = m.group(2)
        for u in set(re.findall(r"url\((https://fonts\.gstatic\.com/[^)\s]+)\)", block)):
            data = fetch(u)
            if not data:
                return None
            ext = os.path.splitext(u.split("?")[0])[1].lower()
            block = block.replace("url(%s)" % u, "url(data:%s;base64,%s)" % (MIME.get(ext, "font/woff2"), base64.b64encode(data).decode("ascii")))
        out.append(block)
    return "\n".join(out) if out else None


def attr(tag, name):
    m = re.search(r"\b%s\s*=\s*([\"'])(.*?)\1" % name, tag, re.I | re.S)
    return m.group(2) if m else None


def run_qa(kp):
    r = subprocess.run([sys.executable, "-B", str(HERE / "qa.py"), str(kp)], capture_output=True, text=True)
    if r.returncode != 0:
        out = (r.stdout or "") + (r.stderr or "")
        lines = [ln for ln in out.splitlines() if ln.startswith(("✗", "Итог"))] or out.splitlines()[-5:]
        print("\n".join(lines), file=sys.stderr)
        print('Сборка остановлена: исправьте строки с ✗ выше и проверьте снова: python3 "%s" "%s"' % (HERE / "qa.py", kp), file=sys.stderr)
        print("Ключ --skip-qa собирает страницу как есть; используйте его только по прямой просьбе человека.", file=sys.stderr)
        sys.exit(1)
    print("qa=ok")


def build(root):
    src = (root / "index.html").read_text(encoding="utf-8")
    fonts = "none"

    # 1. картинка-превью нужна только ссылке в мессенджере, у файла её нет
    src = re.sub(r"<meta\b[^>]*(?:og:image|twitter:image)[^>]*content=\"(?!https?:)[^\"]*\"[^>]*>\s*", "", src, flags=re.I)

    # 2. картинки: в разметке, в srcset, в стилях и в данных блоков (JSON) — внутрь как data:.
    #    Делается до вшивания скриптов: в их коде и комментариях встречаются примеры путей
    def as_data(ref):
        p = local(ref, root, root)
        if p and p.suffix.lower() in MIME:
            return data_uri(p)
        warns.append("нет картинки: " + ref)
        return ref

    def srcset(m):
        items = []
        for c in m.group(2).split(","):
            parts = c.split()
            if parts:
                items.append(" ".join([as_data(parts[0])] + parts[1:]))
        return m.group(1) + ", ".join(items) + m.group(3)
    def images(part):
        part = re.sub(r"(srcset\s*=\s*\")([^\"]*)(\")", srcset, part, flags=re.I)
        part = re.sub(r"([\"'])((?![a-z][a-z0-9+.-]*:|//|#)[^\"'<>\s]+?\.(?:%s)(?:\?[^\"'<>\s]*)?)([\"'])" % IMG_EXT,
                      lambda m: m.group(1) + as_data(m.group(2)) + m.group(3), part, flags=re.I)
        return inline_urls(part, root, root)
    # комментарии разметки не трогаем: в шаблонах в них примеры путей
    src = "".join(x if i % 2 else images(x) for i, x in enumerate(re.split(r"(<!--.*?-->)", src, flags=re.S)))

    # 3. стили: файлы рядом — внутрь страницы; Google Fonts — внутрь, если есть сеть
    def link(m):
        nonlocal fonts
        tag = m.group(0)
        rel, href = (attr(tag, "rel") or "").lower(), attr(tag, "href") or ""
        if "stylesheet" in rel and href.startswith("https://fonts.googleapis.com/"):
            css = google_fonts(href.replace("&amp;", "&"))
            if css:
                fonts = "inline"
                return "<style>\n%s\n</style>" % css
            fonts = "link"
            return tag
        if "stylesheet" in rel:
            p = local(href, root, root)
            if p:
                css = inline_urls(p.read_text(encoding="utf-8"), p.parent, root)
                return "<style>\n%s\n</style>" % re.sub(r"</(style)", r"<\\/\1", css, flags=re.I)
        return tag
    src = re.sub(r"<link\b[^>]*>", link, src, flags=re.I)
    if fonts == "inline":  # шрифты уже внутри: заранее соединяться с Google не нужно
        src = re.sub(r"<link\b[^>]*\brel=\"preconnect\"[^>]*fonts\.(?:googleapis|gstatic)\.com[^>]*>\s*", "", src, flags=re.I)

    # 4. скрипты рядом со страницей — внутрь, на то же место
    def script(m):
        tag, href = m.group(1), attr(m.group(1), "src")
        p = local(href or "", root, root)
        if not p:
            return m.group(0)
        if re.search(r"\b(defer|async)\b|type=[\"']module", tag, re.I):
            warns.append("скрипт %s подключён с defer, async или module: внутри страницы он выполнится раньше" % href)
        js = re.sub(r"</(script)", r"<\\/\1", p.read_text(encoding="utf-8"), flags=re.I)
        return re.sub(r"\s+src\s*=\s*([\"']).*?\1", "", tag, count=1, flags=re.I) + "\n" + js + "\n</script>"
    src = re.sub(r"(<script\b[^>]*\bsrc\s*=[^>]*>)\s*</script>", script, src, flags=re.I)

    # 5. что осталось ссылкой на соседние файлы: смотрим разметку без кода скриптов и стилей
    markup = re.sub(r"(<(script|style)\b[^>]*>).*?</\2>|<!--.*?-->", r"\1", src, flags=re.I | re.S)
    for m in re.finditer(r"\b(?:src|href|poster|data)\s*=\s*([\"'])(.*?)\1", markup, re.I | re.S):
        v = m.group(2).strip()
        if v and not re.match(r"^(?:[a-z][a-z0-9+.-]*:|//|#)", v, re.I):
            warns.append("ссылка на соседний файл осталась: %s — из файла она не откроется" % v[:80])

    # 6. печать в PDF: лист A4 (у страницы своего @page нет)
    if "@page" not in src:
        src = src.replace("</head>", "<style media=\"print\">@page{size:A4;margin:10mm}</style>\n</head>", 1)
    return src, fonts


def find_chrome():
    for c in CHROMES:
        if c and os.path.isfile(c) and os.access(c, os.X_OK):
            return c
    return None


def pdf(html, out):
    ch = find_chrome()
    if not ch:
        return "Chrome не найден: поставьте Google Chrome или сохраните PDF из браузера (Печать → Сохранить как PDF)"
    tmp = tempfile.mkdtemp(prefix="kp-pdf-")
    try:
        if out.exists():
            out.unlink()
        cmd = [ch, "--headless=new", "--user-data-dir=" + os.path.join(tmp, "profile"), "--no-first-run",
               "--no-default-browser-check", "--disable-extensions", "--disable-sync", "--hide-scrollbars",
               "--no-pdf-header-footer", "--print-to-pdf-no-header", "--virtual-time-budget=8000",
               "--print-to-pdf=" + str(out), html.as_uri() + "?open=all"]
        try:
            subprocess.run(cmd, capture_output=True, timeout=120)
        except subprocess.TimeoutExpired:
            return "Chrome не успел за 2 минуты, PDF не получился"
    finally:
        shutil.rmtree(tmp, ignore_errors=True)
    return None if out.is_file() and out.stat().st_size > 0 else "Chrome не вернул PDF"


def size(p):
    n = p.stat().st_size
    return "%.1f МБ" % (n / 1048576) if n >= 1048576 else "%d КБ" % max(1, n // 1024)


def main():
    argv = sys.argv[1:]
    name = None
    if "--name" in argv:
        i = argv.index("--name")
        if i + 1 >= len(argv):
            print("После --name нужно имя файла.", file=sys.stderr)
            return 2
        name = argv[i + 1]
        del argv[i:i + 2]
    flags = {a for a in argv if a.startswith("--")}
    bad = flags - {"--no-pdf", "--skip-qa"}
    args = [a for a in argv if not a.startswith("--")]
    if bad or len(args) != 1:
        print("Использование: python3 standalone.py <папка-КП> [--name <имя>] [--no-pdf] [--skip-qa]", file=sys.stderr)
        return 2
    kp = Path(args[0]).resolve()
    root = kp / "public"
    if not (root / "index.html").is_file():
        print("Не нашёл %s. Сначала создайте КП: new-kp.sh" % (root / "index.html"), file=sys.stderr)
        return 2
    if "--skip-qa" not in flags:
        run_qa(kp)
    name = re.sub(r"[^\w.-]+", "-", name or kp.name, flags=re.U).strip("-.") or "kp"
    name = re.sub(r"\.(html|pdf)$", "", name, flags=re.I)

    html, fonts = build(root.resolve())
    out = kp / "out"
    out.mkdir(exist_ok=True)
    dest = out / (name + ".html")
    dest.write_text(html, encoding="utf-8")
    print("html=%s (%s)" % (dest, size(dest)))
    print({"inline": "fonts=inline (шрифты внутри файла)",
           "link": "fonts=link (сеть недоступна: шрифт подгрузится из Google Fonts, без интернета будет системный)",
           "none": "fonts=none (Google Fonts на странице не подключены)"}[fonts])
    if "--no-pdf" not in flags:
        err = pdf(dest, out / (name + ".pdf"))
        print("pdf=" + ("пропущен: " + err if err else "%s (%s)" % (out / (name + ".pdf"), size(out / (name + ".pdf")))))
    for w in dict.fromkeys(warns):
        print("warn=" + w)
    return 0


if __name__ == "__main__":
    sys.exit(main())
