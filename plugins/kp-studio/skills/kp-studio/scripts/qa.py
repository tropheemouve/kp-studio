#!/usr/bin/env python3
"""kp-studio · проверка КП перед отправкой · by Mindhalla

Использование:
  python3 qa.py <папка-КП | public/index.html> [--online] [--lang ru|en] [--fix]

  --online  проверить, что внешние ссылки открываются
  --fix     меняет файл: расставляет неразрывные пробелы (перед тире, после коротких предлогов,
            между числом и единицей) в тексте страницы и в текстах внутри JSON, а цены
            с атрибутом data-kp-v приводит к данным из kp-data

Ошибки (✗) блокируют отправку, предупреждения (!) стоит прочитать.
Код выхода 1, если есть ошибки. Только стандартная библиотека Python 3.
"""
import html
import json
import math
import os
import re
import sys
import urllib.error
import urllib.request
from html.parser import HTMLParser

# Кальки и жаргон, которые в российском деловом тексте звучат «по-американски».
# Ключ — регулярное выражение, значение — чем заменить.
CALQUES_RU = {
    r"\bоффер\w*": "предложение",
    r"\bлид(ы|ов|ам|ами)?\b": "заявка, обращение",
    r"\bдашборд\w*": "сводный отчёт, панель",
    r"\bартефакт\w*": "результат",
    r"\bупак(овк|ов|у)\w*": "подача, оформление, состав предложения",
    r"\bпродажник\w*": "менеджер по продажам",
    r"\bинсайт\w*": "вывод, наблюдение",
    r"\bчеллендж\w*": "задача, трудность",
    r"\bфидбек\w*|\bфидбэк\w*": "отзыв, обратная связь",
    r"\bапрув\w*": "согласование",
    r"\bскоуп\w*": "объём работ",
    r"\bкастомн\w*": "под заказ, индивидуальный",
    r"\bмайндсет\w*": "подход",
    r"\bвау\b": "убрать",
    r"\bрешени[яе] по цифрам": "решаем по фактическим цифрам",
    r"до первого рубля": "до первых продаж; о тратах — до первых расходов",
    r"\bквалифицированн\w* (лид|заявк)\w*": "целевая заявка",
    r"\bтест кампани\w*|\bтест рекламы": "пробные кампании",
    r"\bбэклог\w*": "список задач",
    r"\bхантинг\w*": "поиск",
    r"\bперформанс\w*": "результат, эффективность",
}
# Технический жаргон в КП на разработку: читает директор, а не программист (copy-ru.md, «Разработка»)
JARGON_DEV_RU = {
    r"\bдвиж(ок|ка|ке|ку|ком|ки|ков)\b": "«общая основа», «одна база объектов»",
    r"\bв[её]рстк\w*|\bсверста\w*": "«Сайт собираю, когда Вы утвердили дизайн»",
    r"\bLighthouse\b|\bPageSpeed\b": "«открывается за 2 секунды на телефоне»",
    r"\bдубл(и|ей|ям|ями|ях)\b": "«чтобы Яндекс не счёл сайты копиями»",
    r"\b301\b|\bредирект\w*": "«старые адреса ведут на новые страницы»",
    r"\bиндексаци\w*|\bВебмастер\w*": "«проверяю, как Яндекс видит сайт»",
    r"\bуязвимост\w*": "«без WordPress: не нужно обновлять плагины»",
    r"\bфронтенд\w*|\bбэкенд\w*|\bдеплой\w*|\bфреймворк\w*": "что получит клиент, без названий технологий",
    r"\bв никуда\b": "факт без оценки: «раздел пока пустой»",
}
INTENSIFIERS_RU =r"\b(очень|действительно|абсолютно|максимально|невероятно|по-настоящему|крайне|уникальн\w*|инновационн\w*|лучш(ий|ая|ее|ие) на рынке)\b"
NOT_X_BUT_Y_RU = r"\bне\b[^.!?\n]{1,40},\s+а\b"
FLUFF_EN = r"\b(leverag\w*|utiliz\w*|synerg\w*|holistic|end-to-end|cutting-edge|best-in-class|world-class|state-of-the-art|seamless\w*|robust|unlock\w*|elevat\w*|empower\w*|supercharg\w*|delv\w*|game-changer|next-level|solutions|reach out|very|really|truly|incredibly|extremely)\b"
NOT_X_BUT_Y_EN = r"\b(not (just|only|merely) [^.!?]{1,40}, (but|it's)|it's not [^.!?]{1,40}, it's)\b"
# вымышленные имена из шаблонов. Одно совпадение может быть настоящим именем, два и больше — остатки шаблона
DEMO_GROUPS = {
    "«Тёплый контур»": r"Тёпл(ый|ого|ому|ым|ом) контур\w*|teply-kontur",
    "Ирина Белова": r"Ирин[аыеу] Белов\w*",
    "Дмитрий Орлов": r"Дмитри[йяю] Орлов\w*",
    "Мария Соколова": r"Мари[яию] Соколов\w*",
    "пометка «демо-данные»": r"[Дд]емо-данные",
}
# XXX и TODO ищем только заглавными и отдельным словом, чтобы не цеплять обычный текст
PLACEHOLDERS = r"(?i:\[НУЖНО|\[NEED|lorem ipsum)|\bTODO\b|\bXXX\b"
KB = {"wall", "funnel", "questions", "sitemap", "gantt", "waffle", "diverge", "compare", "dots", "countdown", "mstrip",
      "blueprint", "scope", "gauges", "flow", "arch"}

PREP_RU = r"(в|во|и|к|ко|с|со|у|о|об|на|по|за|из|от|до|не|ни|а|но|для|без|при|над|под)"
UNIT = r"(тыс|млн|млрд|₽|руб|мес|нед|дн|час|мин|км|м²|шт|лет|года?|этап\w*|направлен\w*|недел\w*|месяц\w*|интервью)"
NB = "\u00a0"
JSON_BLOCK = r'(<script\b[^>]*type="application/json"[^>]*>)(.*?)(</script>)'


def plural_ru(n, forms):
    """Слово после числа: plural_ru(4, ("этап", "этапа", "этапов")) → «этапа»."""
    n = abs(int(n)) % 100
    m = n % 10
    return forms[2] if 10 < n < 20 else forms[1] if 1 < m < 5 else forms[0] if m == 1 else forms[2]


def rules(t, lang, nb):
    """Неразрывные пробелы в одном куске текста. nb — как их писать: &nbsp; в разметке, сам знак в JSON."""
    n = [0]

    def sub(rx, rep, t, flags=0):
        t2, k = re.subn(rx, rep, t, flags=flags)
        n[0] += k
        return t2

    if lang == "ru":
        t = sub(r"[ \t\r\n]+—(?=\s)", nb + "—", t)
        t = sub(r"(\d)[ \t]+" + UNIT, r"\1" + nb + r"\2", t, re.I)
        t = sub(r"(тыс|млн|млрд)[ \t]+(₽|руб|\$|€)", r"\1" + nb + r"\2", t)
        for _ in range(2):
            t = sub(r"(^|[ \t\n(«„])" + PREP_RU + r"[ \t\r\n]+(?=[^\s&<])", r"\1\2" + nb, t, re.I)
    else:
        t = sub(r"(\w)[ \t]+—[ \t]+(\w)", r"\1—\2", t)
    return t, n[0]


def typograph(src, lang):
    """Неразрывные пробелы в текстовых узлах и в строках-значениях JSON (kp-data, настройки блоков).
    В разметку пишется &nbsp;, в JSON — сам знак U+00A0: на вид строка та же, но поиск по тексту с обычным пробелом её не найдёт.
    Возвращает (текст, всего исправлено мест, из них в JSON)."""
    total, in_json = [0], [0]

    def fix(m):
        t, k = rules(m.group(1), lang, "&nbsp;")
        total[0] += k
        return ">" + t + "<"

    def fix_json(block):
        cnt = [0]

        def lit(m):
            body, key = m.group(1), m.group(2) or ""
            if key or not re.search(r"\s", body):  # ключи и значения без пробелов (id, цвета, коды) не трогаем
                return m.group(0)
            t, k = rules(body, lang, NB)
            cnt[0] += k
            return '"' + t + '"'

        new = re.sub(r'"((?:[^"\\]|\\.)*)"(\s*:)?', lit, block)
        try:  # страховка: JSON должен остаться тем же с точностью до вида пробелов
            same = json.dumps(json.loads(new)).replace("\\u00a0", " ") == json.dumps(json.loads(block)).replace("\\u00a0", " ")
        except Exception:  # noqa: BLE001
            same = False
        if not same:
            return block
        total[0] += cnt[0]
        in_json[0] += cnt[0]
        return new

    parts = re.split(r"(<script\b.*?</script>|<style\b.*?</style>|<!--.*?-->)", src, flags=re.S | re.I)
    out = []
    for i, x in enumerate(parts):
        if not i % 2:
            out.append(re.sub(r">([^<]+)<", fix, x))
            continue
        m = re.match(JSON_BLOCK + "$", x, re.S | re.I)
        out.append(m.group(1) + fix_json(m.group(2)) + m.group(3) if m else x)
    return "".join(out), total[0], in_json[0]


def money(k, lang):
    """Форматы сумм — те же, что в assets/kp.js."""
    en = lang == "en"
    scale = k.get("scale") or 1000
    cur = k.get("currency") or ("$" if en else "₽")
    unit = str(k["unit"]) if k.get("unit") is not None else ("" if en else "тыс " + cur)
    unit, cur = unit.replace(NB, " "), cur.replace(NB, " ")  # после --fix в kp-data могут стоять неразрывные пробелы
    before = bool(k["currencyBefore"]) if k.get("currencyBefore") is not None else (en and cur in ("$", "€", "£", "¥"))
    rnd = lambda v: int(math.floor(v + 0.5))  # noqa: E731

    def group(v):
        s = f"{rnd(v):,}"
        return s if en else s.replace(",", " ")

    def full(v):
        return cur + group(v) if before else group(v) + " " + cur

    def in_unit(v):
        return group(v) + " " + unit if unit else full(v * scale)

    def mln(v):
        s = ("%.2f" % (rnd(v * scale / 1e4) / 100)).rstrip("0").rstrip(".")
        return s if en else s.replace(".", ",")

    def short(v):
        if v * scale < 1e6:
            return in_unit(v)
        if en:
            return cur + mln(v) + "M" if before else mln(v) + "M " + cur
        return mln(v) + " млн " + cur

    return {"unit": in_unit, "short": short, "mln": mln, "full": full}


def pkg_total(k):
    """Цена пакета, как в assets/kp.js: package.total, а без total — сумма этапов (пакет без скидки). 0 — пакета нет."""
    p = k.get("package")
    if not isinstance(p, dict):
        return 0
    return p.get("total") or sum(pay.get("v", 0) for s in k.get("stages", []) for pay in s.get("pays", []))


def kpv_value(key, k):
    """Сумма для data-kp-v: dir:<id>, stage:<код>, package, all. None — ссылка ни на что."""
    kind, _, ref = key.partition(":")
    stages = k.get("stages", [])
    pays = lambda s: sum(p.get("v", 0) for p in s.get("pays", []))  # noqa: E731
    if kind == "dir" and ref in {d.get("id") for d in k.get("directions", [])}:
        return sum(pays(s) for s in stages if s.get("dir") == ref)
    if kind == "stage":
        st = [s for s in stages if str(s.get("code")) == ref]
        return pays(st[0]) if st else None
    if kind == "package" and not ref:
        return pkg_total(k)
    if kind == "all" and not ref:
        return sum(pays(s) for s in stages)
    return None


KPV = re.compile(r'<(\w+)\b([^>]*\bdata-kp-v="([^"]*)"[^>]*)>([^<]*)</\1>')


def kpv_scan(src, k, lang):
    """Элементы с data-kp-v: (совпадение, ожидаемый текст или None, число для data-to)."""
    fm = money(k, lang)
    for m in KPV.finditer(src):
        attrs, key = m.group(2), m.group(3)
        v = kpv_value(key, k)
        if v is None:
            yield m, None, None
            continue
        if not v:
            continue
        f = re.search(r'\bdata-fmt="(\w+)"', attrs)
        f = f.group(1) if f else ""
        if f == "mln":
            pre, suf = (re.search(r'\bdata-%s="([^"]*)"' % a, attrs) for a in ("pre", "suf"))
            n = fm["mln"](v)
            yield m, (html.unescape(pre.group(1)) if pre else "") + n + (html.unescape(suf.group(1)) if suf else ""), n.replace(",", ".")
        else:
            yield m, fm["short"](v) if f == "short" else fm["unit"](v), None


def kpv_fix(src, k, lang):
    """Приводит запасной текст цен к данным. Возвращает (текст, сколько мест изменено)."""
    out, pos, n = [], 0, 0
    norm = lambda t: re.sub(r"[\s\u00a0]+", " ", html.unescape(t)).strip()  # noqa: E731
    for m, want, to in kpv_scan(src, k, lang):
        if want is None:
            continue
        tag, attrs = m.group(1), m.group(2)
        if to is not None and "data-to=" in attrs:
            dec = len(to.split(".")[1]) if "." in to else 0
            attrs2 = re.sub(r'\bdata-to="[^"]*"', f'data-to="{to}"', attrs)
            attrs2 = re.sub(r'\bdata-dec="[^"]*"', f'data-dec="{dec}"', attrs2) if "data-dec=" in attrs2 else attrs2 + f' data-dec="{dec}"'
        else:
            attrs2 = attrs
        if norm(m.group(4)) == want and attrs2 == attrs:
            continue
        n += 1
        out.append(src[pos:m.start()] + f"<{tag}{attrs2}>" + html.escape(want, quote=False).replace(" ", "&nbsp;") + f"</{tag}>")
        pos = m.end()
    out.append(src[pos:])
    return "".join(out), n


def strings(v, out):
    """Все тексты из JSON: их видит читатель, значит, проверяем как текст страницы."""
    if isinstance(v, str):
        if re.search(r"[\sА-Яа-яЁё]", v):
            out.append(v)
    elif isinstance(v, list):
        for x in v:
            strings(x, out)
    elif isinstance(v, dict):
        for x in v.values():
            strings(x, out)


# ── повторы, объём и противоречия ────────────────────────────────────────────
# Предупреждения, не ошибки: длинное КП с одним и тем же фактом в пяти местах не читают,
# но решать, что убрать, человеку. Правила — в copy-ru.md, «У каждого факта один дом».

BLOCK_TAGS = {"address", "article", "aside", "blockquote", "br", "button", "dd", "details", "div", "dl", "dt", "fieldset",
              "figcaption", "figure", "footer", "form", "h1", "h2", "h3", "h4", "h5", "h6", "header", "hr", "li", "main",
              "nav", "ol", "p", "section", "summary", "table", "td", "th", "tr", "ul"}
VOID_TAGS = {"area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "param", "source", "track", "wbr"}
WORD = re.compile(r"[0-9A-Za-zА-Яа-яЁё]+(?:[-'’][0-9A-Za-zА-Яа-яЁё]+)*")
# ориентир объёма текста (слов на странице вместе с текстами живых блоков); свой — <meta name="kp-words" content="…">
WORD_LIMIT = {"development": 2000, "marketing": 2100, "proposal": 1100, "portfolio": 900}
WORD_LIMIT_SMALL = 1200   # небольшая сделка (до 500 тыс ₽): компактная сборка, presets.md
REPEAT_MIN = 4            # факт или фраза в четырёх местах и больше — повтор (у цены три законных места)


class Segments(HTMLParser):
    """Видимый текст по блокам: [(раздел, [(кусок, привязан)])]. Без шапки, меню, подвала, скрытого и скриптов.
    «Привязан» — текст внутри data-kp-v и data-kp: цены из kp-data и калькулятор, их повторы не считаем."""

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.out, self.stack, self.buf = [], [], []

    def _state(self):
        skip = any(e[1] for e in self.stack)
        bound = any(e[2] for e in self.stack)
        sec = next((e[3] for e in reversed(self.stack) if e[3]), "")
        return skip, bound, sec

    def _flush(self):
        if self.buf:  # в буфер попадают только непустые куски
            self.out.append((self.buf[0][2], [(t, b) for t, b, _ in self.buf]))
        self.buf = []

    def handle_starttag(self, tag, attrs):
        a = {k: (v or "") for k, v in attrs}
        if tag in BLOCK_TAGS:
            self._flush()
        if tag in VOID_TAGS:
            return
        cls = a.get("class", "").split()
        skip = (tag in ("head", "script", "style", "template", "noscript", "svg", "nav", "footer") or "hidden" in a
                or (tag == "header" and "top" in cls) or (tag == "a" and "skip" in cls))
        self.stack.append((tag, skip, "data-kp-v" in a or "data-kp" in a, a.get("id", "") if tag == "section" else ""))

    def handle_endtag(self, tag):
        if tag in BLOCK_TAGS:
            self._flush()
        if any(e[0] == tag for e in self.stack):  # незакрытые вложенные теги закрываются вместе с родителем
            while self.stack and self.stack.pop()[0] != tag:
                pass

    def handle_data(self, data):
        skip, bound, sec = self._state()
        if not skip and data.strip():
            self.buf.append((data, bound, sec))

    def close(self):
        super().close()
        self._flush()


def stem(w):
    """Грубая основа слова: «объектов», «объекта» → «объект». Для поиска повторов хватает."""
    w = w.lower().replace("ё", "е")
    if len(w) <= 3 or not re.match(r"[а-я]", w):
        return w.rstrip("s") if len(w) > 3 else w
    return re.sub(r"(ами|ями|ого|его|ому|ему|ов|ев|ей|ам|ям|ах|ях|ом|ем|ой|ий|ый|ая|яя|ое|ее|ые|ие|ую|юю|ых|их|а|я|ы|и|у|ю|о|е|ь)$", "", w)[:6]


NUM_WORDS = {"один": 1, "одна": 1, "одно": 1, "одну": 1, "два": 2, "две": 2, "три": 3, "четыре": 4, "пять": 5,
             "шесть": 6, "семь": 7, "восемь": 8, "девять": 9, "десять": 10}
MONTH_RX = r"(январ|феврал|март|апрел|ма[йяе]|июн|июл|август|сентябр|октябр|ноябр|декабр)\w*"
TIME_UNITS = r"(недел|месяц|час|минут|секунд|год|лет$|дн[яейь]|день|week|month|day|hour)"
PAY_WORDS = re.compile(r"аванс|расч[её]т|оплат|плат[её]ж|предоплат|начале этапа|после сдачи|upfront|payment|deposit", re.I)
FACT_STOP = {"или", "для", "при", "без", "под", "над", "это", "как", "что", "где", "все", "уже", "еще", "ещё", "так",
             "тот", "его", "она", "они", "них", "раз", "and", "the", "for", "per", "out"}
FACT_RX = re.compile(r"(?<![\w.,–-])(\d{1,3}(?:[   ]\d{3})+|\d+)(?:,(\d+))?[  ]*(?:(тыс|млн|млрд)\.?[  ]*)?"
                     r"(₽|руб\w*|%|[A-Za-zА-Яа-яЁё]{3,})?")
NUMW_RX = re.compile(r"(?<![\w-])(" + "|".join(NUM_WORDS) + r")[  ]+([А-Яа-яЁё]{3,})", re.I)
CUR_RX = re.compile(r"([$€£])[  ]?(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d+))?[  ]?([kKM])?\b")


def facts(text, lang):
    """Числа с единицей в тексте: [(ключ, как написано)]. «300 тыс ₽» и «300 000 ₽» — один факт, «три концепции» и «3 концепции» — тоже."""
    out = []
    if lang == "en":
        for m in CUR_RX.finditer(text):
            v = float(m.group(2).replace(",", "") + "." + (m.group(3) or "0")) * {"k": 1e3, "K": 1e3, "M": 1e6}.get(m.group(4) or "", 1)
            out.append((f"{m.group(1)}{v:g}", m.group(0).strip()))
    for m in FACT_RX.finditer(text):
        n, frac, mult, unit = m.group(1), m.group(2), m.group(3), m.group(4)
        digits = re.sub(r"\D", "", n)
        if (not unit and not mult) or text[m.end():m.end() + 1] in ("–", "-"):
            continue  # голое число или начало вилки «50–70 тыс ₽»
        if unit == "%" and PAY_WORDS.search(text):
            continue  # доли платежа («50% в начале этапа») повторяются у каждого этапа по делу
        if digits.startswith("0") or (len(digits) == 4 and 1900 <= int(digits) <= 2100):
            continue  # номер пункта «01» и год
        if unit and re.match(MONTH_RX + "$", unit, re.I):
            continue  # дата: у платежей и этапов они повторяются по делу
        if lang == "en" and unit and not mult and m.start() and text[m.start() - 1] in "$€£":
            continue
        v = float(digits + "." + (frac or "0")) * {"тыс": 1e3, "млн": 1e6, "млрд": 1e9}.get((mult or "").lower(), 1)
        if mult or (unit and re.match(r"₽|руб", unit, re.I)):
            key = f"{v:g} ₽"
        elif unit == "%":
            key = f"{v:g}%"
        elif unit.lower().replace("ё", "е") in FACT_STOP or re.match(TIME_UNITS, unit, re.I):
            continue  # сроки этапов («2 недели») совпадают по делу; противоречия в сроках ищет contradictions()
        else:
            key = f"{v:g} {stem(unit)}"
        out.append((key, m.group(0).strip()))
    if lang != "en":
        for m in NUMW_RX.finditer(text):
            if m.group(2).lower() in FACT_STOP or re.match(MONTH_RX + "$", m.group(2), re.I) or re.match(TIME_UNITS, m.group(2), re.I):
                continue
            out.append((f"{NUM_WORDS[m.group(1).lower()]:g} {stem(m.group(2))}", m.group(0)))
    return out


PHRASE_STOP = {"этот", "этого", "этой", "эти", "чтобы", "после", "потом", "также", "тоже", "если", "когда", "каждый",
               "каждого", "каждую", "всего", "есть", "будет", "можно", "нужно", "только", "ваша", "вашей", "вашу", "ваши",
               "вашим", "ваше", "вашего", "наши", "свой", "своя", "свои", "своё", "свое", "своего", "один", "одна", "одно",
               "одну", "между", "через", "перед", "около", "более", "менее", "with", "your", "that", "this", "from", "will",
               "have", "each", "after", "when", "what"}


def phrases(segs, n_min=3, n_max=5):
    """Повторы фраз из 3–5 слов (по основам): [(фраза как написана, сколько раз, разделы)]."""
    seen = {}
    for sec, text in segs:
        for sent in re.split(r"[.!?;…]+", text):
            toks = [(stem(w), w) for w in WORD.findall(sent) if not w.isdigit()]
            for n in range(n_min, n_max + 1):
                for i in range(len(toks) - n + 1):
                    g = toks[i:i + n]
                    content = [s for s, w in g if len(w) >= 4 and w.lower() not in PHRASE_STOP
                               and not re.match(MONTH_RX + "$|" + TIME_UNITS, w, re.I)]  # «январь — февраль · 6 недель» — не фраза
                    if len(content) < 2:
                        continue
                    key = tuple(s for s, _ in g)
                    seen.setdefault(key, {"text": " ".join(w for _, w in g), "secs": []})["secs"].append(sec)
    rep = sorted(((k, v) for k, v in seen.items() if len(v["secs"]) >= REPEAT_MIN), key=lambda kv: (-len(kv[0]), -len(kv[1]["secs"])))
    chosen = []
    for k, v in rep:
        c = len(v["secs"])

        def covered(s, cs):
            n = len(k)
            inside = any(s[j:j + n] == k for j in range(len(s) - n + 1))
            shifted = n == len(s) and (k[:-1] == s[1:] or k[1:] == s[:-1])
            return (inside and c < cs + 2) or (shifted and c <= cs + 1)

        if any(covered(s, cs) for s, cs, _, _ in chosen):
            continue
        chosen.append((k, c, v["text"], v["secs"]))
    return [(t, c, secs) for _, c, t, secs in sorted(chosen, key=lambda x: -x[1])]


def where(secs):
    """«brief, price ×2, next» — в каких разделах встретился повтор."""
    cnt = {}
    for s in secs:
        cnt[s or "без раздела"] = cnt.get(s or "без раздела", 0) + 1
    return ", ".join(s + (f" ×{c}" if c > 1 else "") for s, c in cnt.items())


# противоречия: один предмет, два срока («код — с первого дня» и «код — после оплаты»)
SUBJECTS = {"код": r"\bкод\w*|исходн\w*", "домены": r"\bдомен\w*", "хостинг": r"\bхостинг\w*", "доступы": r"\bдоступ\w*"}
EARLY = r"с первого дня|с самого начала|при старте|до начала работ|сразу(?! после)"
LATE = r"после (?:полной |окончательной |финальной |последней )?оплаты|после расч[её]та|после последнего платежа|после подписания акта|после сдачи|после запуска"
NUM_DUR = dict(NUM_WORDS, **{"одну": 1, "полторы": 1.5, "полтора": 1.5})
DUR_RX = re.compile(r"\bза (?:(\d+(?:,\d+)?|" + "|".join(NUM_DUR) + r")[  ]+)?(недел\w*|месяц\w*|дн(?:я|ей|ь)\b)"
                    r"|\b(\d+|" + "|".join(NUM_DUR) + r")[  ]+(недел\w*|месяц\w*)[  ]+работы", re.I)
MON = r"(?:январ|феврал|март|апрел|ма[йяе]|июн|июл|август|сентябр|октябр|ноябр|декабр)[а-яё]*"
RANGE_RX = re.compile(r"(?<!\d)(\d{1,2})(?:[  ]+(" + MON + r"))?[  ]*[–—-][  ]*(\d{1,2})(?!\d)[  ]+(" + MON + r")", re.I)
MONTH_IDX = ["январ", "феврал", "март", "апрел", "ма", "июн", "июл", "август", "сентябр", "октябр", "ноябр", "декабр"]


def month_of(word):
    w = word.lower()
    return next((i for i, p in enumerate(MONTH_IDX) if w.startswith(p) and (p != "ма" or re.match(r"ма[йяе]", w))), None)


def ranges(text):
    """Диапазоны дат в тексте: [(позиция, начало, конец)] в днях от начала года; «22 декабря — 16 января» переходит через год."""
    out = []
    for m in RANGE_RX.finditer(text):
        e_mon = month_of(m.group(4))
        s_mon = month_of(m.group(2)) if m.group(2) else e_mon
        if s_mon is None or e_mon is None:
            continue
        a, b = s_mon * 30.44 + int(m.group(1)), e_mon * 30.44 + int(m.group(3))
        if b < a:
            b += 365
        out.append((m.start(), a, b))
    return out


def contradictions(segs):
    """Подсказки о возможных противоречиях: [текст]. Проверяет человек, скрипт только показывает места."""
    hints, timing = [], {}
    segs = [(sec, re.sub(r"[\s  ]+", " ", text)) for sec, text in segs]
    for sec, text in segs:
        for sent in re.split(r"(?<=[.!?])\s+", text):
            prev = 0
            for m in re.finditer(EARLY + "|" + LATE, sent, re.I):
                clause = sent[prev:m.end()]
                kind = "early" if re.fullmatch(EARLY, m.group(0), re.I) else "late"
                for name, rx in SUBJECTS.items():
                    if re.search(rx, clause, re.I):
                        timing.setdefault(name, {}).setdefault(kind, sent.strip())
                prev = m.end()
    for name, t in timing.items():
        if "early" in t and "late" in t:
            q = lambda s: s if len(s) <= 90 else s[:87] + "…"  # noqa: E731
            hints.append(f"Возможное противоречие: {name} — «{q(t['early'])}» и «{q(t['late'])}». Оставьте один срок.")
    by_sec = {}
    for sec, text in segs:
        by_sec.setdefault(sec, []).append(text)
    for sec, texts in by_sec.items():
        all_r = [r for t in texts for r in ranges(t)]
        if all_r and max(r[1] for r in all_r) - min(r[1] for r in all_r) > 180:  # декабрь и январь в одном разделе: январь — следующего года
            all_r = [(p0, a + 365, b + 365) if a < 180 else (p0, a, b) for p0, a, b in all_r]
        for t in texts:
            for m in DUR_RX.finditer(t):
                num, unit = (m.group(1), m.group(2)) if m.group(2) else (m.group(3), m.group(4))
                k = 1 if not num else float(num.replace(",", ".")) if num[0].isdigit() else NUM_DUR[num.lower()]
                days = k * (7 if unit.lower().startswith("недел") else 30 if unit.lower().startswith("месяц") else 1)
                own = ranges(t)
                if own:  # срок рядом с датами — сверяем с ближайшим диапазоном
                    _, a, b = min(own, key=lambda r: abs(r[0] - m.start()))
                elif all_r:  # иначе — с датами всего раздела
                    a, b = min(r[1] for r in all_r), max(r[2] for r in all_r)
                else:
                    continue
                span = b - a + 1
                if span > days * 1.6 or days > span * 1.6:
                    weeks = round(span / 7)
                    hints.append(f"Срок «{m.group(0)}» (раздел {sec or '—'}) не сходится с датами: по датам ≈{weeks} "
                                 f"{plural_ru(weeks, ('неделя', 'недели', 'недель'))}. Если это чистое время работы, скажите это рядом с датами или уберите срок.")
    return hints


def kp_texts(k):
    """Тексты этапов из kp-data, которые страница показывает в спецификациях."""
    out = []
    for s in k.get("stages", []):
        for key in ("title", "when", "note"):
            if isinstance(s.get(key), str):
                out.append(s[key])
        for key in ("does", "gets"):
            out += [x for x in s.get(key) or [] if isinstance(x, str)]
    return out


def preset_of(src, metas):
    """Пресет страницы: meta kp-preset, а без неё — по живым блокам."""
    p = (metas.get("kp-preset") or "").split()
    if p:
        return p[0]
    kinds = set(re.findall(r'data-kb="([\w-]+)"', src))
    if kinds & {"blueprint", "scope", "gauges", "flow", "arch"}:
        return "development"
    if kinds & {"wall", "funnel", "questions", "waffle", "diverge", "compare", "dots"}:
        return "marketing"
    return "proposal"


class Page(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.text, self.refs, self.links, self.metas = [], [], [], {}
        self.title, self.lang, self.kp_data = "", "", None
        self._skip = 0
        self._in_title = False
        self._in_data = False
        self._data = []

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "html":
            self.lang = a.get("lang", "")
        if tag in ("script", "style"):
            self._skip += 1
            if tag == "script" and a.get("id") == "kp-data":
                self._in_data = True
        if tag == "title":
            self._in_title = True
        if tag == "meta":
            k = a.get("name") or a.get("property")
            if k:
                self.metas[k] = a.get("content", "")
        for key in ("src", "href"):
            v = a.get(key)
            if v and tag in ("img", "script", "link", "a", "source"):
                (self.links if tag == "a" else self.refs).append(v)

    def handle_endtag(self, tag):
        if tag in ("script", "style"):
            self._skip = max(0, self._skip - 1)
            if self._in_data:
                self._in_data = False
                self.kp_data = "".join(self._data)
        if tag == "title":
            self._in_title = False

    def handle_data(self, data):
        if self._in_data:
            self._data.append(data)
        elif self._in_title:
            self.title += data
        elif not self._skip:
            self.text.append(data)


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    online = "--online" in sys.argv
    lang = None
    if "--lang" in sys.argv and sys.argv.index("--lang") + 1 < len(sys.argv):
        lang = sys.argv[sys.argv.index("--lang") + 1]
        args = [a for a in args if a != lang]
        lang = "en" if lang == "en" else "ru"
    if not args:
        print(__doc__)
        return 2
    path = args[0]
    if os.path.isdir(path):
        path = os.path.join(path, "public", "index.html") if os.path.isdir(os.path.join(path, "public")) else os.path.join(path, "index.html")
    if not os.path.isfile(path):
        print(f"✗ Не нашёл страницу: {path}")
        return 1
    base = os.path.dirname(os.path.abspath(path))
    src = open(path, encoding="utf-8").read()
    p = Page()
    p.feed(src)
    lang = lang or (p.lang or "ru")[:2]
    errors, warns = [], []

    def data_of(page):
        if page.kp_data is None:
            return None
        try:
            return json.loads(page.kp_data)
        except Exception as e:  # noqa: BLE001
            return e

    k = data_of(p)
    if "--fix" in sys.argv:
        src, n1, nj = typograph(src, lang)
        n2 = 0
        if isinstance(k, dict):
            src, n2 = kpv_fix(src, k, lang)
        open(path, "w", encoding="utf-8").write(src)
        print(f"· Типографика: исправлено мест {n1}" + (f" · цены приведены к данным: {n2}" if n2 else ""))
        if nj:
            print(f"· Из них в JSON (kp-data и data-kb) — {nj}: там стоит сам знак U+00A0, а не &nbsp;. "
                  "Править эти строки по видимому тексту не выйдет: ищите с [ \\u00a0] вместо пробела или правьте значение по ключу JSON.")
        p = Page()
        p.feed(src)
        k = data_of(p)

    # разметка без скриптов и комментариев (строки сохраняются): для поиска блоков и заглушек
    blank = lambda m: "\n" * m.group(0).count("\n")  # noqa: E731
    markup = re.sub(r"<script\b(?![^>]*application/json)[^>]*>.*?</script>|<!--.*?-->", blank, src, flags=re.S | re.I)
    scan = re.sub(r"data:[^\"'\s)]+", "data:", src)

    # тексты из JSON тоже видит читатель: проверяем их вместе с текстом страницы
    jtexts = []
    if isinstance(k, dict):
        strings(k, jtexts)
    for m in re.finditer(r'data-kb="[\w-]+"[^>]*>\s*' + JSON_BLOCK, markup, re.S):
        try:
            strings(json.loads(m.group(2)), jtexts)
        except Exception:  # noqa: BLE001
            pass
    page_text = re.sub(r"\s+", " ", " ".join(p.text)).strip()
    flat = re.sub(r"[\s\u00a0\u202f\u2009]+", " ", page_text)  # для поиска цифр: все виды пробелов — обычный пробел
    text = re.sub(r"\s+", " ", page_text + " " + " ".join(jtexts)).strip()

    def ctx(m):
        s = max(0, m.start() - 30)
        return "…" + text[s:m.end() + 30].strip() + "…"

    # 1. демо и незаполненные места
    if "kp-demo" in p.metas:
        errors.append("Остались демо-данные шаблона: удалите <meta name=\"kp-demo\"> после замены всего текста.")
    for m in re.finditer(PLACEHOLDERS, scan):
        line = scan.count("\n", 0, m.start()) + 1
        errors.append(f"Незаполненное место, строка {line}: {scan[m.start():m.start() + 60].splitlines()[0]}")
    demo = [name for name, rx in DEMO_GROUPS.items() if re.search(rx, src)]
    if demo and "kp-demo" not in p.metas:
        if len(demo) > 1:
            errors.append("Метка kp-demo снята, но в странице остался текст шаблона: " + ", ".join(demo) + ". Замените его данными клиента.")
        else:
            warns.append(f"В странице встречается имя из шаблона: {demo[0]}. Если это настоящее имя, оставьте; если осталось от шаблона, замените.")
    for href in p.links:
        if href.rstrip("/") in ("https://t.me", "http://t.me", "mailto:", "tel:", "https://example.com"):
            errors.append(f"Ссылка-заглушка: {href}")

    # 2. обязательные метаданные
    if not p.title.strip():
        errors.append("Нет <title>.")
    if not p.lang:
        warns.append("У <html> нет атрибута lang.")
    for key in ("description", "og:title", "og:image"):
        if not p.metas.get(key):
            warns.append(f"Нет meta {key}: превью ссылки в мессенджерах будет пустым.")
    og = p.metas.get("og:image", "")
    if og and not og.startswith("http") and not os.path.exists(os.path.join(base, og.lstrip("/"))):
        warns.append(f"Картинки-превью {og} нет: запустите bash scripts/og.sh <папка-КП>.")
    if p.metas.get("robots", "").find("noindex") < 0:
        warns.append("Нет meta robots noindex: КП может попасть в поиск.")

    # 3. локальные файлы
    local_js = []
    for r in p.refs + p.links:
        if re.match(r"^(https?:|mailto:|tel:|data:|#|//)", r) or not r:
            continue
        f = os.path.join(base, r.split("#")[0].split("?")[0])
        if not os.path.exists(f):
            errors.append(f"Файл не найден: {r}")
        elif f.endswith(".js"):
            local_js.append(f)

    # 4. данные о стоимости
    if isinstance(k, Exception):
        errors.append(f"kp-data: JSON не читается ({k}).")
    elif isinstance(k, dict):
        try:
            fm = money(k, lang)
            dirs = {d["id"] for d in k.get("directions", [])}
            months = k.get("months", [])
            base_sum = 0
            for s in k.get("stages", []):
                if s.get("dir") not in dirs:
                    errors.append(f"Этап {s.get('code')}: направление «{s.get('dir')}» не описано в directions.")
                for pay in s.get("pays", []):
                    base_sum += pay.get("v", 0)
                    if not 0 <= pay.get("m", -1) < len(months):
                        errors.append(f"Этап {s.get('code')}: месяц {pay.get('m')} вне списка months.")
            for d in k.get("directions", []):
                ds = sum(pay.get("v", 0) for s in k.get("stages", []) if s.get("dir") == d["id"] for pay in s.get("pays", []))
                rng = d.get("range")
                print(f"· {d.get('name', d['id'])}: {fm['unit'](ds)}")
                if ds and fm["unit"](ds) not in flat and fm["short"](ds) not in flat:
                    warns.append(f"«{d.get('name')}»: сумма этапов {fm['unit'](ds)}, но такой цифры в тексте страницы нет. Сверьте цену в карточке направления.")
                if rng and not rng[0] <= ds <= rng[1]:
                    warns.append(f"«{d.get('name')}»: сумма этапов {ds} вне вилки {rng[0]}–{rng[1]}.")
                if not any(s.get("dir") == d["id"] for s in k.get("stages", [])):
                    errors.append(f"У направления «{d.get('name')}» нет ни одного этапа.")
                if d.get("color") and not re.match(r"^(#[0-9a-fA-F]{3,8}|accent|accent-d|accent-dd|light|mint|glow|ink|dark|soft|line|(rgb|hsl)a?\([^)]*\)|var\(--[\w-]+\))$", str(d["color"])):
                    warns.append(f"«{d.get('name')}»: цвет «{d['color']}» не похож на hex или слово палитры (accent, ink, light…).")
            pkg = pkg_total(k)
            if pkg and pkg > base_sum:
                warns.append(f"Цена пакета {pkg} больше суммы этапов {base_sum}: скидки нет, проверьте.")
            ns = len(k.get("stages", []))
            print(f"· Стоимость: {ns} {plural_ru(ns, ('этап', 'этапа', 'этапов'))}, сумма {fm['unit'](base_sum)}"
                  + (f", пакет {fm['unit'](pkg)}" + (" без скидки" if pkg == base_sum else "") if pkg else ""))
            # цены в тексте, привязанные к данным
            norm = lambda t: re.sub(r"[\s\u00a0]+", " ", html.unescape(t)).strip()  # noqa: E731
            for m, want, _ in kpv_scan(markup, k, lang):
                line = markup.count("\n", 0, m.start()) + 1
                if want is None:
                    errors.append(f"Строка {line}: data-kp-v=\"{m.group(3)}\" — такого направления или этапа нет в kp-data.")
                elif norm(m.group(4)) != want:
                    warns.append(f"Строка {line}: в тексте «{norm(m.group(4))}», по данным «{want}». Запустите qa.py --fix: он подставит цифру из kp-data.")
        except Exception as e:  # noqa: BLE001
            errors.append(f"kp-data: не удалось разобрать данные ({e.__class__.__name__}: {e}).")

    # 4б. живые блоки: имя известно, настройки читаются
    custom = set()
    for js in [src] + [open(f, encoding="utf-8", errors="replace").read() for f in local_js]:
        custom.update(re.findall(r"KPBlocks\.add\(\s*['\"]([\w-]+)['\"]", js))
    for m in re.finditer(r'data-kb="([\w-]+)"', markup):
        kind = m.group(1)
        if kind not in KB and kind not in custom:
            errors.append(f"Неизвестный блок data-kb=\"{kind}\". Готовые: {', '.join(sorted(KB))}. "
                          "Свой блок регистрируется в assets/hero.js: KPBlocks.add('" + kind + "', function (el, kb) { … }) — см. references/hero.md.")
    for m in re.finditer(r'data-kb="([\w-]+)"[^>]*>\s*' + JSON_BLOCK, markup, re.S):
        try:
            json.loads(m.group(3))
        except Exception as e:  # noqa: BLE001
            line = markup.count("\n", 0, m.start()) + 1
            errors.append(f"Блок {m.group(1)}, строка {line}: JSON не читается ({e}).")
    if "data-kb=" in markup and "kp-blocks.js" not in src:
        errors.append("На странице есть живые блоки (data-kb), но не подключён assets/kp-blocks.js.")
    # стиль страницы (scripts/style.py): у стиля, кроме studio, должен быть свой файл рядом со страницей
    ms = re.search(r'<html\b[^>]*\bdata-kp-style="([a-z]+)"', src)
    if ms and ms.group(1) != "studio":
        css = f"assets/styles/{ms.group(1)}.css"
        if css not in src or not os.path.isfile(os.path.join(base, css)):
            errors.append(f"Стиль страницы «{ms.group(1)}», но {css} не подключён или не лежит в public/. Поставьте стиль заново: python3 scripts/style.py <папка-КП> {ms.group(1)}.")

    # 5. язык и стиль: текст страницы вместе с текстами из kp-data и настроек блоков
    if lang == "ru":
        for rx, repl in CALQUES_RU.items():
            for m in re.finditer(rx, text, re.I):
                warns.append(f"Калька «{m.group(0)}» → {repl}: {ctx(m)}")
        if preset_of(src, p.metas) == "development":
            for rx, repl in JARGON_DEV_RU.items():
                ms = list(re.finditer(rx, text, re.I))
                if ms:
                    n = f" ×{len(ms)}" if len(ms) > 1 else ""
                    warns.append(f"Технический жаргон «{ms[0].group(0)}»{n} → {repl} (copy-ru.md, «Разработка»): {ctx(ms[0])}")
        for m in re.finditer(INTENSIFIERS_RU, text, re.I):
            warns.append(f"Усилитель или штамп «{m.group(0)}»: замените фактом. {ctx(m)}")
        for m in re.finditer(NOT_X_BUT_Y_RU, text, re.I):
            warns.append(f"Конструкция «не …, а …»: скажите прямо. {ctx(m)}")
        # тире в диапазонах («ноябрь — декабрь», «2026 — 2027») грамматически обязательны, их не считаем
        MONTHS = r"(январ|феврал|март|апрел|ма[йяе]|июн|июл|август|сентябр|октябр|ноябр|декабр)\w*"
        ranged = len(re.findall(MONTHS + r"(\s+\d{4})?[\s\u00a0]+—\s+" + MONTHS, text, re.I)) + len(re.findall(r"\d[\s\u00a0]+—\s+\d", text))
        dashes = text.count("—") - ranged
        if text and dashes / max(1, len(text)) * 1000 > 4:
            warns.append(f"Много длинных тире: {dashes} на {len(text)} {plural_ru(len(text), ('знак', 'знака', 'знаков'))} (без диапазонов дат). Оставьте только грамматически нужные.")
    if lang == "en":
        for m in re.finditer(FLUFF_EN, text, re.I):
            warns.append(f"Filler word \"{m.group(0)}\": replace with a fact (copy-en.md). {ctx(m)}")
        for m in re.finditer(NOT_X_BUT_Y_EN, text, re.I):
            warns.append(f"\"Not X, but Y\" pattern: say what it is. {ctx(m)}")
        dashes = text.count("—")
        if text and dashes / max(1, len(text)) * 1000 > 3:
            warns.append(f"Too many em dashes: {dashes}. Keep one per paragraph at most.")
    excl = text.count("!")
    if excl > 2:
        warns.append(f"Восклицательных знаков: {excl}. В деловом тексте хватит одного, в приветствии.")

    # 5б. объём, повторы фактов и фраз, возможные противоречия — по видимому тексту и текстам живых блоков
    sp = Segments()
    sp.feed(src)
    sp.close()
    secpos = [(m.start(), m.group(1)) for m in re.finditer(r'<section\b[^>]*\bid="([^"]+)"', src)]
    sec_at = lambda pos: next((s for p0, s in reversed(secpos) if p0 <= pos), "")  # noqa: E731
    segs = [(sec, " ".join(t for t, _ in parts)) for sec, parts in sp.out]
    free = [(sec, " ".join("¦" if b else t for t, b in parts)) for sec, parts in sp.out]  # без цен из kp-data и калькулятора
    jsegs = []
    for m in re.finditer(r'data-kb="[\w-]+"[^>]*>\s*' + JSON_BLOCK, src, re.S):
        try:
            lst = []
            strings(json.loads(m.group(3)), lst)
            jsegs += [(sec_at(m.start()), s) for s in lst]
        except Exception:  # noqa: BLE001
            pass
    if isinstance(k, dict) and 'data-kp="specs"' in src:  # тексты этапов видны в спецификациях
        jsegs += [(sec_at(src.find('data-kp="specs"')), s) for s in kp_texts(k)]
    words = sum(len(WORD.findall(t)) for _, t in segs + jsegs)
    preset = preset_of(src, p.metas)
    limit, why = WORD_LIMIT.get(preset, WORD_LIMIT["proposal"]), f"для пресета {preset}"
    if isinstance(k, dict):
        total = (pkg_total(k) or sum(pay.get("v", 0) for s in k.get("stages", []) for pay in s.get("pays", []))) * (k.get("scale") or 1000)
        if (k.get("currency") or ("$" if lang == "en" else "₽")) == "₽" and 0 < total <= 500_000 and limit > WORD_LIMIT_SMALL:
            limit, why = WORD_LIMIT_SMALL, "для сделки до 500 тыс ₽"
    if re.fullmatch(r"\d{3,5}", p.metas.get("kp-words", "")):
        limit, why = int(p.metas["kp-words"]), "из meta kp-words"
    print(f"· Объём: {words} {plural_ru(words, ('слово', 'слова', 'слов'))} (ориентир {why} — до {limit})")
    if words > limit:
        warns.append(f"Текст длинный: {words} {plural_ru(words, ('слово', 'слова', 'слов'))}, ориентир {why} — до {limit}. "
                     "Сократите на треть: уберите повторы и разделы, которые пересказывают другие (copy-ru.md, «Сокращение»; presets.md, компактная сборка).")
    fcount = {}
    for sec, t in free + jsegs:
        for key, surf in facts(t, lang):
            fcount.setdefault(key, [surf, []])[1].append(sec)
    rep = sorted(((v[0], v[1]) for v in fcount.values() if len(v[1]) >= REPEAT_MIN), key=lambda x: -len(x[1]))
    times = lambda n: f"{n} {plural_ru(n, ('раз', 'раза', 'раз'))}"  # noqa: E731
    for surf, secs in rep[:8]:
        surf = re.sub(r"[  ]+", " ", surf)
        warns.append(f"Повтор факта «{surf}» — {times(len(secs))} ({where(secs)}).")
    if rep:
        warns.append((f"И ещё повторов фактов: {len(rep) - 8}. " if len(rep) > 8 else "")
                     + "У каждого факта один дом: цена — на первом экране, в «Коротко» и в «Стоимости», остальное — один раз, "
                     "в других местах ссылка на раздел (copy-ru.md, «У каждого факта один дом»). Цены с data-kp-v и калькулятор не считаются.")
    prep = phrases(segs + jsegs)
    for t, c, secs in prep[:8]:
        warns.append(f"Повтор фразы «{t}» — {times(c)} ({where(secs)}).")
    if prep:
        warns.append((f"И ещё повторов фраз: {len(prep) - 8}. " if len(prep) > 8 else "")
                     + "Скажите это один раз там, где читатель об этом спросит. Название этапа в трёх местах — знак, что этапы показаны трижды (presets.md, компактная сборка).")
    if isinstance(k, dict):
        npay = sum(len(s.get("pays", [])) for s in k.get("stages", []))
        shown = [n for n, a in (("график по месяцам", 'data-kp="months"'), ("спецификации", 'data-kp="specs"')) if a in src]
        if 0 < npay <= 4 and shown:
            warns.append(f"Платежей всего {npay}, а на странице ещё {' и '.join(shown)}: они повторяют те же суммы. "
                         "Хватит списка «Когда платить» с датами (presets.md, компактная сборка).")
    if lang == "ru":
        warns += contradictions(segs + jsegs)

    # 6. внешние ссылки
    if online:
        seen = set()
        for href in p.links:
            if not href.startswith("http") or href in seen:
                continue
            seen.add(href)
            try:
                req = urllib.request.Request(href, headers={"User-Agent": "Mozilla/5.0 (kp-studio link check)"})
                code = urllib.request.urlopen(req, timeout=15).status
            except urllib.error.HTTPError as e:
                code = e.code
            except Exception as e:  # noqa: BLE001
                code = f"нет ответа ({e.__class__.__name__})"
            if code != 200:
                note = " (LinkedIn отвечает 999 роботам, в браузере откроется)" if code == 999 else ""
                warns.append(f"Ссылка {href} → {code}{note}")
        print(f"· Внешних ссылок проверено: {len(seen)}")

    for e in errors:
        print("✗", e)
    for w in warns:
        print("!", w)
    print(f"Итог: ошибок {len(errors)}, предупреждений {len(warns)} · {path}")
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
