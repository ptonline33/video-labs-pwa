#!/usr/bin/env python3
"""Generate simple PNG app icons without external image libraries."""
import math
import struct
import zlib
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1] / "public"


def clamp(value, low=0.0, high=1.0):
    return max(low, min(high, value))


def inside_triangle(px, py, a, b, c):
    def sign(p1, p2, p3):
        return (p1[0] - p3[0]) * (p2[1] - p3[1]) - (p2[0] - p3[0]) * (p1[1] - p3[1])

    d1 = sign((px, py), a, b)
    d2 = sign((px, py), b, c)
    d3 = sign((px, py), c, a)
    has_neg = d1 < 0 or d2 < 0 or d3 < 0
    has_pos = d1 > 0 or d2 > 0 or d3 > 0
    return not (has_neg and has_pos)


def rounded_alpha(px, py, radius=0.22):
    qx = abs(px - 0.5) - (0.5 - radius)
    qy = abs(py - 0.5) - (0.5 - radius)
    d = math.hypot(max(qx, 0.0), max(qy, 0.0)) + min(max(qx, qy), 0.0) - radius
    return clamp(0.5 - d * 30.0)


def sample(px, py, maskable):
    dist = math.hypot(px - 0.5, py - 0.5)
    glow = clamp(1.0 - dist * 1.7) ** 2
    bg = (
        8 + int(18 * glow),
        12 + int(38 * glow),
        24 + int(46 * glow),
    )

    scale = 0.76 if maskable else 1.0
    center = 0.5
    half = 0.235 * scale
    a = (center - half * 0.85, center - half)
    b = (center + half, center)
    c = (center - half * 0.85, center + half)

    triangle = inside_triangle(px, py, a, b, c)
    if triangle:
        mix = clamp((px - (center - half)) / (2 * half))
        fill = (
            int(45 + (129 - 45) * mix),
            int(212 + (140 - 212) * mix),
            int(191 + (248 - 191) * mix),
        )
        return fill[0], fill[1], fill[2], 255

    alpha = 255 if maskable else int(255 * rounded_alpha(px, py))
    return bg[0], bg[1], bg[2], alpha


def write_png(path, size, maskable=False):
    raw = bytearray()
    step = 2  # supersampling
    for y in range(size):
        raw.append(0)  # filter type
        for x in range(size):
            totals = [0, 0, 0, 0]
            for sy in range(step):
                for sx in range(step):
                    px = (x + (sx + 0.5) / step) / size
                    py = (y + (sy + 0.5) / step) / size
                    color = sample(px, py, maskable)
                    for index in range(4):
                        totals[index] += color[index]
            for value in totals:
                raw.append(int(value / (step * step)))

    def chunk(kind, data):
        payload = kind + data
        return struct.pack(">I", len(data)) + payload + struct.pack(">I", zlib.crc32(payload) & 0xFFFFFFFF)

    header = struct.pack(">IIBBBBB", size, size, 8, 6, 0, 0, 0)
    png = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", header) + chunk(b"IDAT", zlib.compress(bytes(raw), 9)) + chunk(b"IEND", b"")
    path.write_bytes(png)


if __name__ == "__main__":
    write_png(ROOT / "icon-192.png", 192)
    write_png(ROOT / "icon-512.png", 512)
    write_png(ROOT / "icon-512-maskable.png", 512, maskable=True)
    print("Wrote icon-192.png, icon-512.png, icon-512-maskable.png")
