#!/usr/bin/env python3
"""Generates Brain's black-and-white modern-art backgrounds (generative art: attractors, ridgelines, moire, halftone, contours,
flow fields, Truchet tiles, dithering, wave interference, a Swiss-style composition). Needs numpy and Pillow.
    python3 make_art.py [output folder] [seed]
Files are named "Title, Made for Brain (2026).jpg" so Brain's plaque shows the title."""
import sys, os, math
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

W, H = 2400, 1500
OUT = sys.argv[1] if len(sys.argv) > 1 else 'out'
SEED = int(sys.argv[2]) if len(sys.argv) > 2 else 7
os.makedirs(OUT, exist_ok=True)

def smooth(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def blur(a, r): return np.asarray(Image.fromarray((np.clip(a, 0, 1) * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(r)), dtype=np.float32) / 255
def finish(a, name, grain=.025, vig=.55, seed=0):
    rng = np.random.default_rng(seed)
    y, x = np.mgrid[0:H, 0:W].astype(np.float32); d = np.hypot((x - W / 2) / (W / 2), (y - H / 2) / (H / 2))
    a = a * (1 - vig * smooth(.55, 1.45, d) ** 1.4) + rng.normal(0, grain, a.shape).astype(np.float32)
    img = Image.fromarray((np.clip(a, 0, 1) * 255).astype('uint8'), 'L')
    img.save(os.path.join(OUT, f'{name}, Made for Brain (2026).jpg'), quality=86, optimize=True)
    return img
def pil(arr): return Image.fromarray((np.clip(arr, 0, 1) * 255).astype('uint8'), 'L')
def down(img): return np.asarray(img.resize((W, H), Image.LANCZOS), dtype=np.float32) / 255
def grid(): y, x = np.mgrid[0:H, 0:W].astype(np.float32); return x, y

# 1. a strange attractor: millions of orbits piled up into a glowing knot
def attractor(a, b, c, d, name, seed):
    rng = np.random.default_rng(seed); n = 260000
    x = rng.uniform(-1, 1, n).astype(np.float32); y = rng.uniform(-1, 1, n).astype(np.float32); acc = np.zeros((H, W), np.float32)
    ex = 2.6; sc = H * .46 / ex
    for t in range(140):
        x, y = np.sin(a * y) + c * np.cos(a * x), np.sin(b * x) + d * np.cos(b * y)
        if t < 12: continue
        px = (W / 2 + x * sc).astype(int); py = (H / 2 + y * sc).astype(int); m = (px >= 0) & (px < W) & (py >= 0) & (py < H)
        acc += np.bincount(py[m] * W + px[m], minlength=W * H).reshape(H, W)
    v = np.log1p(acc); v = v / np.percentile(v, 99.8); v = np.clip(v, 0, 1) ** 1.6
    return finish(v * .95 + blur(v, 14) * .55, name, seed=seed)

# 2. ridgelines: stacked waveforms that hide each other, like a pulsar plot
def ridgelines(name, seed):
    rng = np.random.default_rng(seed); S = 2; img = Image.new('L', (W * S, H * S), 8); dr = ImageDraw.Draw(img)
    N = 78; x0, x1 = int(W * .2) * S, int(W * .8) * S; xs = np.linspace(x0, x1, 360); u = (xs - x0) / (x1 - x0)
    freqs = rng.uniform(10, 70, 14); amps = rng.uniform(.2, 1, 14); ph = rng.uniform(0, 6.28, (N, 14))
    for i in range(N):
        base = (H * .2 + i * (H * .66 / N)) * S
        env = np.exp(-((u - .5) / .2) ** 2) * (.55 + .45 * np.sin(i * .21 + 1)) + .06
        h = sum(amps[k] * np.sin(freqs[k] * u + ph[i, k]) for k in range(14)); h = np.abs(h) * env * 70 * S
        pts = list(zip(xs, base - h)); dr.polygon(pts + [(x1, H * S), (x0, H * S)], fill=8); dr.line(pts, fill=235, width=3 * S, joint='curve')
    return finish(down(img), name, vig=.6, seed=seed)

# 3. moire: three ring systems whose overlap makes the pattern
def moire(name, seed):
    x, y = grid(); r = lambda cx, cy: np.hypot(x - cx, y - cy)
    s = np.sin(r(W * .38, H * .46) * .22) * np.sin(r(W * .62, H * .54) * .22) + .6 * np.sin(r(W * .5, H * .1) * .17)
    v = (smooth(-.08, .08, s) * .93 + .03) * .62
    return finish(v, name, seed=seed)

# 4. halftone sphere: lit by dots only
def halftone(name, seed):
    S = 2; img = Image.new('L', (W * S, H * S), 0); dr = ImageDraw.Draw(img); cell = 15 * S; cx, cy, R = W * S * .5, H * S * .5, 560 * S
    L = np.array([-.5, -.6, .62]); L /= np.linalg.norm(L); ang = math.radians(32); ca, sa = math.cos(ang), math.sin(ang)
    for i in range(-80, 200):
        for j in range(-80, 200):
            u, v = i * cell, j * cell; px, py = ca * u - sa * v, sa * u + ca * v
            if not (0 <= px < W * S and 0 <= py < H * S): continue
            dx, dy = (px - cx) / R, (py - cy) / R; rr = dx * dx + dy * dy
            if rr < 1: n = np.array([dx, dy, math.sqrt(1 - rr)]); lum = max(0, n @ L) ** .9 * .95 + .03
            else: lum = .22 * (1 - py / (H * S)) ** 1.5 + .02 + .1 * math.exp(-(rr - 1) * 3)
            rad = cell * .64 * math.sqrt(min(lum, 1))
            if rad > .6: dr.ellipse((px - rad, py - rad, px + rad, py + rad), fill=240)
    return finish(down(img), name, grain=.02, vig=.45, seed=seed)

# 5. contours: a map of a landscape that does not exist
def contours(name, seed):
    rng = np.random.default_rng(seed); x, y = grid(); f = np.zeros((H, W), np.float32)
    for _ in range(9): cx, cy, s = rng.uniform(0, W), rng.uniform(0, H), rng.uniform(260, 620); f += rng.choice([-1, 1]) * rng.uniform(.5, 1) * np.exp(-((x - cx) ** 2 + (y - cy) ** 2) / (2 * s * s))
    for _ in range(6): f += rng.uniform(.04, .1) * np.sin(x * rng.uniform(.002, .008) + y * rng.uniform(.002, .008) + rng.uniform(0, 6))
    L = 30; g = f * L; gy, gx = np.gradient(g); mag = np.hypot(gx, gy) + 1e-4; fr = g - np.floor(g); dist = np.minimum(fr, 1 - fr) / mag
    k = np.floor(g).astype(int); w = np.where(k % 5 == 0, 2.2, 1.0); v = np.clip(w - dist * 1.2 + .4, 0, 1) * np.clip(w / 1.0, .55, 1)
    return finish(v * .92, name, seed=seed)

# 6. flow field: ten thousand strokes following one invisible current
def flow(name, seed):
    rng = np.random.default_rng(seed); S = 2; img = Image.new('RGB', (W * S, H * S), (6, 6, 6)); dr = ImageDraw.Draw(img, 'RGBA')
    ph = rng.uniform(0, 6.28, 6); fq = rng.uniform(.0007, .0022, (6, 2)) / S
    def ang(px, py): return sum(math.sin(px * fq[k, 0] + py * fq[k, 1] + ph[k]) for k in range(6)) * 1.1
    for _ in range(7000):
        px, py = rng.uniform(0, W * S), rng.uniform(0, H * S); pts = [(px, py)]
        for _ in range(int(rng.integers(60, 260))): a = ang(px, py); px += math.cos(a) * 5 * S; py += math.sin(a) * 5 * S; pts.append((px, py))
        dr.line(pts, fill=(255, 255, 255, int(rng.integers(14, 46))), width=S + int(rng.integers(0, 2)))
    return finish(down(img.convert('L')), name, grain=.02, seed=seed)

# 7. a Swiss-style composition: one disc, a field of lines, a few hard shapes
def swiss(name, seed):
    S = 2; img = Image.new('L', (W * S, H * S), 10); dr = ImageDraw.Draw(img)
    cx, cy, R = 1500 * S, 700 * S, 600 * S
    for y in range(120 * S, 1380 * S, 26 * S): dr.line([(150 * S, y), (1000 * S, y)], fill=190, width=3 * S)
    dr.ellipse((cx - R, cy - R, cx + R, cy + R), fill=238)
    dr.pieslice((cx - R, cy - R, cx + R, cy + R), 90, 270, fill=10)
    dr.ellipse((cx - R * .52, cy - R * .52, cx + R * .52, cy + R * .52), outline=10, width=5 * S)
    dr.rectangle((1900 * S, 1040 * S, 2200 * S, 1340 * S), fill=238)
    dr.rectangle((1980 * S, 1040 * S, 2000 * S, 1340 * S), fill=10)
    for k in range(7): dr.rectangle(((1020 + k * 34) * S, 120 * S, (1034 + k * 34) * S, (1380 - k * 130) * S), fill=225)
    dr.line([(150 * S, 1380 * S), (2250 * S, 1380 * S)], fill=238, width=3 * S)
    dr.line([(cx, 90 * S), (cx, 1410 * S)], fill=90, width=S); dr.line([(100 * S, cy), (2300 * S, cy)], fill=90, width=S)
    return finish(down(img), name, grain=.02, vig=.4, seed=seed)

# 8. Truchet tiles: quarter arcs that weave into endless curves
def truchet(name, seed):
    rng = np.random.default_rng(seed); S = 2; t = 100 * S; img = Image.new('L', (W * S, H * S), 8); dr = ImageDraw.Draw(img)
    for i in range(-1, W * S // t + 2):
        for j in range(-1, H * S // t + 2):
            x, y = i * t, j * t
            if rng.random() < .5: dr.arc((x - t // 2, y - t // 2, x + t // 2, y + t // 2), 0, 90, fill=236, width=15 * S // 2); dr.arc((x + t // 2, y + t // 2, x + 3 * t // 2, y + 3 * t // 2), 180, 270, fill=236, width=15 * S // 2)
            else: dr.arc((x + t // 2, y - t // 2, x + 3 * t // 2, y + t // 2), 90, 180, fill=236, width=15 * S // 2); dr.arc((x - t // 2, y + t // 2, x + t // 2, y + 3 * t // 2), 270, 360, fill=236, width=15 * S // 2)
    return finish(down(img), name, grain=.02, vig=.65, seed=seed)

# 9. dither orb: three glowing spheres built from 1-bit pixels
def dither(name, seed):
    w, h = W // 5, H // 5; y, x = np.mgrid[0:h, 0:w].astype(np.float32); f = .08 * (1 - y / h)
    for cx, cy, R, k in ((.5, .52, .34, 1), (.2, .3, .12, .8), (.84, .72, .15, .85)):
        dx, dy = (x / w - cx) * (w / h) / R, (y / h - cy) / R; rr = dx * dx + dy * dy
        sph = np.where(rr < 1, np.clip((-.5 * dx - .6 * dy + .62 * np.sqrt(np.clip(1 - rr, 0, 1))), 0, 1) ** 1.1, 0) * k
        f = np.maximum(f, sph) + .22 * np.exp(-np.clip(rr - 1, 0, None) * 4) * (rr >= 1) * k
    b = np.array([[0, 32, 8, 40, 2, 34, 10, 42], [48, 16, 56, 24, 50, 18, 58, 26], [12, 44, 4, 36, 14, 46, 6, 38], [60, 28, 52, 20, 62, 30, 54, 22],
                  [3, 35, 11, 43, 1, 33, 9, 41], [51, 19, 59, 27, 49, 17, 57, 25], [15, 47, 7, 39, 13, 45, 5, 37], [63, 31, 55, 23, 61, 29, 53, 21]]) / 64
    thr = np.tile(b, (h // 8 + 1, w // 8 + 1))[:h, :w]; bits = (f > thr).astype(np.float32)
    big = np.kron(bits, np.ones((5, 5), np.float32))[:H, :W]
    return finish(big * .92 + .02, name, grain=.015, vig=.5, seed=seed)

# 10. wave interference from five sources
def waves(name, seed):
    rng = np.random.default_rng(seed); x, y = grid(); s = np.zeros((H, W), np.float32)
    for _ in range(5): cx, cy = rng.uniform(.1, .9) * W, rng.uniform(.1, .9) * H; s += np.cos(np.hypot(x - cx, y - cy) * rng.uniform(.045, .075))
    v = (smooth(-.12, .12, np.sin(s * 1.7)) * .9 + .04) * .6
    return finish(blur(v, .8), name, seed=seed)

if __name__ == '__main__':
    pieces = [lambda: attractor(-1.4, 1.6, 1.0, .7, 'Orbit', SEED), lambda: ridgelines('Signal', SEED), lambda: moire('Beat', SEED), lambda: halftone('Dot Study', SEED),
              lambda: contours('Elevation', SEED), lambda: flow('Current', SEED), lambda: swiss('Disc and Line', SEED), lambda: truchet('Weave', SEED),
              lambda: dither('Three Bodies', SEED), lambda: waves('Interference', SEED), lambda: attractor(-1.7, 1.3, -.1, -1.21, 'Orbit II', SEED + 1),
              lambda: attractor(1.5, -1.8, 1.6, .9, 'Orbit III', SEED + 2)]
    for i, p in enumerate(pieces): p(); print('made', i + 1, '/', len(pieces), flush=True)
