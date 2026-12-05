"""Generate the same geometric Q as SVG, PNG and favicon using only stdlib."""
from pathlib import Path
import struct
import zlib

ROOT = Path(__file__).resolve().parents[1] / 'src/renderer/public'
ICONS = ROOT / 'img/icons'
SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><rect width="128" height="128" rx="28" fill="#0b57d0"/><ellipse cx="61" cy="59" rx="30" ry="33" fill="none" stroke="white" stroke-width="12"/><path d="m80 80 23 23" stroke="white" stroke-width="12" stroke-linecap="round"/></svg>\n'


def pixel(x, y):
    # Match the SVG ellipse stroke and round tail; a 4x sample grid antialiases it.
    visible = not ((x < 28 or x > 100) and (y < 28 or y > 100))
    if not visible:
        cx = 28 if x < 28 else 100
        cy = 28 if y < 28 else 100
        visible = (x - cx) ** 2 + (y - cy) ** 2 <= 28 ** 2
    outer = ((x - 61) / 36) ** 2 + ((y - 59) / 39) ** 2 <= 1
    inner = ((x - 61) / 24) ** 2 + ((y - 59) / 27) ** 2 < 1
    t = max(0, min(1, ((x - 80) * 23 + (y - 80) * 23) / (23 * 23 * 2)))
    tail = (x - 80 - t * 23) ** 2 + (y - 80 - t * 23) ** 2 <= 36
    return (255, 255, 255, 255) if (outer and not inner or tail) else (11, 87, 208, 255 if visible else 0)


def png(size):
    raw = bytearray()
    for y in range(size):
        raw.append(0)
        for x in range(size):
            samples = [pixel((x + (sx + .5) / 4) * 128 / size, (y + (sy + .5) / 4) * 128 / size) for sy in range(4) for sx in range(4)]
            raw.extend(round(sum(p[i] for p in samples) / 16) for i in range(4))
    def chunk(kind, data):
        return struct.pack('>I', len(data)) + kind + data + struct.pack('>I', zlib.crc32(kind + data))
    return b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', size, size, 8, 6, 0, 0, 0)) + chunk(b'IDAT', zlib.compress(raw, 9)) + chunk(b'IEND', b'')


ICONS.mkdir(parents=True, exist_ok=True)
(ICONS / 'icon.svg').write_text(SVG)
for filename, size in [('favicon.png', 32), ('apple-touch-icon.png', 180), ('icon-192.png', 192), ('icon-512.png', 512), ('icon.png', 512), ('icon-maskable.png', 512)]:
    (ICONS / filename).write_bytes(png(size))
small = (ICONS / 'favicon.png').read_bytes()
(ROOT / 'favicon.ico').write_bytes(struct.pack('<HHH', 0, 1, 1) + struct.pack('<BBBBHHII', 32, 32, 0, 0, 1, 32, len(small), 22) + small)
