#!/usr/bin/env python3
"""kp-studio · пустой ли снимок · by Mindhalla

Использование:
  python3 png_blank.py <файл.png>
      код выхода 0 — картинка одноцветная (Chrome вернул пустой кадр или кусок за концом страницы), 1 — на ней что-то есть
  python3 png_blank.py --tail <кусок.png> <пустой.png>
      код выхода 0 — нижние 32 строки куска одного цвета с пустым куском: страница кончилась внутри этого куска

Нужен для shot-full.sh: пустой кусок внутри страницы переснимается, пустой кусок за её концом завершает съёмку.
Только стандартная библиотека.
"""
import os
import struct
import sys
import zlib

sys.dont_write_bytecode = True
TAIL = 32


def blank(path, limit=160_000_000):
    data = open(path, "rb").read()
    if data[:8] != b"\x89PNG\r\n\x1a\n":
        return False
    pos, idat, head = 8, [], None
    while pos + 8 <= len(data):
        size, kind = struct.unpack(">I4s", data[pos:pos + 8])
        body = data[pos + 8:pos + 8 + size]
        if kind == b"IHDR":
            head = struct.unpack(">IIBBBBB", body[:13])
        elif kind == b"IDAT":
            idat.append(body)
        elif kind == b"IEND":
            break
        pos += 12 + size
    if not head:
        return False
    width, height, depth, ctype, _, _, interlace = head
    channels = {0: 1, 2: 3, 3: 1, 4: 2, 6: 4}.get(ctype)
    if not channels or interlace or not width or not height:
        return False
    row = 1 + (width * channels * depth + 7) // 8
    if row * height > limit:
        return False
    raw = zlib.decompressobj().decompress(b"".join(idat), row * height)
    if len(raw) < row * height:
        return False
    # у одноцветной картинки все строки одинаковы с точностью до способа записи строки (их пять)
    kinds = set()
    for y in range(height):
        kinds.add(raw[y * row:(y + 1) * row])
        if len(kinds) > 6:
            return False
    return True


def ends_like(part, empty):
    """Нижние строки куска — сплошной цвет пустого куска: дальше страницы нет."""
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    from brand import read_png  # noqa: E402

    a, b = read_png(part), read_png(empty)
    if not a or not b or a[0] != b[0] or a[2] != b[2]:
        return False
    w, h, bpp, rows = a
    color = bytes(b[3][0][:bpp]) * w
    return all(bytes(r) == color for r in rows[max(0, h - TAIL):])


if __name__ == "__main__":
    args = sys.argv[1:]
    try:
        if len(args) == 3 and args[0] == "--tail":
            sys.exit(0 if ends_like(args[1], args[2]) else 1)
        if len(args) == 1:
            sys.exit(0 if blank(args[0]) else 1)
    except Exception:  # noqa: BLE001
        sys.exit(1)
    print(__doc__)
    sys.exit(2)
