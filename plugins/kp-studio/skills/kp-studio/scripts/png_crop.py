#!/usr/bin/env python3
"""kp-studio · обрезать PNG по ширине · by Mindhalla

  png_crop.py <in.png> <out.png> <ширина>

Нужен shot.sh: фоновый Chrome не открывает окно уже 500 px, поэтому узкие
снимки делаются через рамку и обрезаются. Только стандартная библиотека.
"""
import os
import struct
import sys
import zlib

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from brand import read_png  # noqa: E402


def chunk(typ, data):
    return struct.pack(">I", len(data)) + typ + data + struct.pack(">I", zlib.crc32(typ + data) & 0xFFFFFFFF)


def main():
    if len(sys.argv) != 4:
        print(__doc__)
        return 2
    src, out, w = sys.argv[1], sys.argv[2], int(sys.argv[3])
    img = read_png(src)
    if not img:
        print("Не смог прочитать PNG (нужен 8-битный RGB или RGBA без чересстрочности).", file=sys.stderr)
        return 1
    W, H, bpp, rows = img
    w = min(w, W)
    raw = b"".join(b"\x00" + bytes(r[: w * bpp]) for r in rows)
    ihdr = struct.pack(">IIBBBBB", w, H, 8, 2 if bpp == 3 else 6, 0, 0, 0)
    with open(out, "wb") as f:
        f.write(b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", zlib.compress(raw, 6)) + chunk(b"IEND", b""))
    return 0


if __name__ == "__main__":
    sys.exit(main())
