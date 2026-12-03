#!/usr/bin/env python3
"""Pick the best photos from a folder and turn them into hand-painted backgrounds for Brain.

Runs only on this computer. Your photos are never uploaded and never changed: originals are only read,
and new files are written to the output folder.

  python3 paint_backgrounds.py pick  <photo_folder> [--count 12] [--sheet picks.jpg]
  python3 paint_backgrounds.py paint <photo_or_folder> ... [--out DIR] [--place Virginia] [--artist "Your Name"]
  python3 paint_backgrounds.py all   <photo_folder> [--count 12] [--out DIR] [--place Virginia]

Default output: ~/Pictures/Wallpaper Rotation (the folder Brain reads for backgrounds; override with BRAIN_ART).
Needs: pip install "opencv-python-headless<5" pillow numpy   (and pillow-heif for iPhone .HEIC photos)
Use OpenCV 4: version 5 removed the face detector this tool uses to skip photos of people.
"""
import argparse
import datetime as dt
import os
import sys
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageOps

try:  # iPhone photos are usually HEIC
    import pillow_heif
    pillow_heif.register_heif_opener()
except Exception:
    pass

EXTS = {'.jpg', '.jpeg', '.png', '.heic', '.heif', '.webp'}
DEFAULT_OUT = Path(os.environ.get('BRAIN_ART') or Path.home() / 'Pictures' / 'Wallpaper Rotation')


# ---------------------------------------------------------------- loading
def load(path, max_edge=None):
    """Read an image upright (EXIF rotation applied) as a BGR uint8 array, plus its EXIF year if any."""
    im = Image.open(path)
    year = None
    try:
        raw = im.getexif()
        date = raw.get(306) or raw.get_ifd(0x8769).get(36867)  # DateTime / DateTimeOriginal
        if date:
            year = int(str(date)[:4])
    except Exception:
        pass
    if max_edge and im.format == 'JPEG':
        im.draft('RGB', (max_edge, max_edge))  # decode at reduced size: several times faster for big camera photos
    im = ImageOps.exif_transpose(im).convert('RGB')
    if max_edge and max(im.size) > max_edge:
        s = max_edge / max(im.size)
        im = im.resize((round(im.width * s), round(im.height * s)), Image.LANCZOS)
    return cv2.cvtColor(np.asarray(im), cv2.COLOR_RGB2BGR), year


def shot_time(path):
    """When the photo was taken (seconds): EXIF time if present, else the file's modified time."""
    try:
        raw = Image.open(path).getexif()
        date = raw.get_ifd(0x8769).get(36867) or raw.get(306)
        if date:
            return dt.datetime.strptime(str(date)[:19], '%Y:%m:%d %H:%M:%S').timestamp()
    except Exception:
        pass
    try:
        return Path(path).stat().st_mtime
    except OSError:
        return 0.0


def find_photos(folder):
    p = Path(folder).expanduser()
    if p.is_file():
        return [p]
    return sorted(f for f in p.rglob('*') if f.suffix.lower() in EXTS and not f.name.startswith('.'))


# ---------------------------------------------------------------- picking
_FACES = None


def faces_area(gray):
    """Fraction of the picture covered by faces (backgrounds with big faces are skipped: they are other people's photos)."""
    global _FACES
    if _FACES is None:
        if not hasattr(cv2, 'CascadeClassifier'):
            sys.exit('This OpenCV has no face detector (OpenCV 5). Run: pip install "opencv-python-headless<5"')
        _FACES = cv2.CascadeClassifier(cv2.data.haarcascades + 'haarcascade_frontalface_default.xml')
        if _FACES.empty():
            sys.exit('Could not load the face detector data that comes with OpenCV. Reinstall opencv-python-headless<5.')
    found = _FACES.detectMultiScale(gray, 1.1, 6, minSize=(max(24, gray.shape[1] // 30),) * 2)
    return sum(w * h for (_x, _y, w, h) in found) / float(gray.shape[0] * gray.shape[1])


def dhash(gray):
    s = cv2.resize(gray, (9, 8), interpolation=cv2.INTER_AREA)
    return (s[:, 1:] > s[:, :-1]).flatten()


def score(path):
    """Higher is better. Returns (score, details) or None if the file can't be used."""
    try:
        full = Image.open(path).size
        img, _ = load(path, max_edge=900)
    except Exception as e:
        return None, f'unreadable ({e.__class__.__name__})'
    h, w = img.shape[:2]
    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    if max(full) < 1400:
        return None, f'too small ({full[0]}x{full[1]})'
    if w < h * 1.15:
        return None, 'portrait (does not fill a landscape screen)'
    sharp = cv2.Laplacian(gray, cv2.CV_64F).var()
    sharp_s = min(1.0, sharp / 250.0)
    mean = gray.mean() / 255.0
    expo = 1.0 - min(1.0, abs(mean - 0.46) / 0.46)                       # best near mid-grey, worst at black or white
    clip = float(((gray < 6) | (gray > 249)).mean())
    expo *= 1.0 - min(1.0, clip * 4)
    b, g, r = [c.astype(np.float32) for c in cv2.split(img)]
    rg, yb = np.abs(r - g), np.abs(0.5 * (r + g) - b)
    colorful = min(1.0, (np.sqrt(rg.std() ** 2 + yb.std() ** 2) + 0.3 * np.sqrt(rg.mean() ** 2 + yb.mean() ** 2)) / 90.0)
    # detail spread: a picture with interest across the frame, not one blob in a corner
    edges = cv2.Canny(gray, 60, 160)
    cells = [edges[i * h // 3:(i + 1) * h // 3, j * w // 3:(j + 1) * w // 3].mean() for i in range(3) for j in range(3)]
    spread = min(1.0, np.mean(np.array(cells) > 2.0) * 1.3)
    fa = faces_area(gray)
    if fa > 0.015:
        return None, f'faces ({fa:.0%} of the picture)'
    total = 0.30 * sharp_s + 0.25 * expo + 0.25 * colorful + 0.20 * spread
    return total, f'sharp {sharp_s:.2f} exposure {expo:.2f} color {colorful:.2f} spread {spread:.2f}'


def pick(folder, count, min_gap=120, verbose=True):
    cands, skipped = [], []
    files = find_photos(folder)
    for i, f in enumerate(files):
        if verbose and i and i % 25 == 0:
            print(f'  looked at {i} of {len(files)} photos...', file=sys.stderr, flush=True)
        s, why = score(f)
        if s is None:
            skipped.append((f, why))
            continue
        img, _ = load(f, max_edge=200)
        cands.append((s, f, why, dhash(cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)), shot_time(f)))
    cands.sort(key=lambda c: -c[0])
    chosen = []
    for s, f, why, hsh, t in cands:  # one photo per moment: skip look-alikes and anything shot within min_gap seconds of a pick
        if all(int((hsh != c[3]).sum()) > 12 and abs(t - c[4]) >= min_gap for c in chosen):
            chosen.append((s, f, why, hsh, t))
        if len(chosen) >= count:
            break
    if verbose:
        print(f'{len(cands)} usable photos, {len(skipped)} skipped.')
        for f, why in skipped[:15]:
            print(f'  skipped {f.name}: {why}')
        for i, (s, f, why, _h, _t) in enumerate(chosen, 1):
            print(f'{i:2d}. {s:.2f}  {f.name}   [{why}]')
    return [c[1] for c in chosen]


def contact_sheet(files, out, cols=4, cell=420):
    rows = (len(files) + cols - 1) // cols
    sheet = np.full((rows * (cell * 2 // 3 + 28), cols * cell, 3), 24, np.uint8)
    for i, f in enumerate(files):
        img, _ = load(f, max_edge=cell)
        img = cv2.resize(img, (cell - 8, cell * 2 // 3 - 8), interpolation=cv2.INTER_AREA)
        y, x = (i // cols) * (cell * 2 // 3 + 28), (i % cols) * cell
        sheet[y + 4:y + 4 + img.shape[0], x + 4:x + 4 + img.shape[1]] = img
        cv2.putText(sheet, f'{i + 1}', (x + 10, y + cell * 2 // 3 + 18), cv2.FONT_HERSHEY_SIMPLEX, 0.6, (230, 230, 230), 1, cv2.LINE_AA)
    cv2.imwrite(str(out), sheet, [cv2.IMWRITE_JPEG_QUALITY, 88])


# ---------------------------------------------------------------- painting
def _noise(h, w, scale, rng):
    n = rng.random((h // scale + 2, w // scale + 2)).astype(np.float32)
    return cv2.resize(n, (w, h), interpolation=cv2.INTER_CUBIC)


def flow_field(gray, radius, rng):
    """Smooth stroke directions: follow edges where the picture has them, sweep gently across flat areas (sky, walls)."""
    h, w = gray.shape
    g = cv2.GaussianBlur(gray, (0, 0), 1.5)
    gx, gy = cv2.Sobel(g, cv2.CV_32F, 1, 0, ksize=3), cv2.Sobel(g, cv2.CV_32F, 0, 1, ksize=3)
    sig = max(2.0, radius * 1.2)
    jxx, jyy, jxy = (cv2.GaussianBlur(a, (0, 0), sig) for a in (gx * gx, gy * gy, gx * gy))
    theta = 0.5 * np.arctan2(2 * jxy, jxx - jyy) + np.pi / 2             # along the edge, not across it
    coh = np.sqrt((jxx - jyy) ** 2 + 4 * jxy ** 2) / (jxx + jyy + 1e-3)
    coh = np.clip(coh * np.clip((jxx + jyy) / 200.0, 0, 1), 0, 1)        # no edge here -> no pull
    slow = (_noise(h, w, max(40, radius * 6), rng) - 0.5) * 0.9 * np.pi  # lazy sweep for flat areas, mostly horizontal
    c2, s2 = coh * np.cos(2 * theta) + (1 - coh) * np.cos(2 * slow), coh * np.sin(2 * theta) + (1 - coh) * np.sin(2 * slow)
    ang = 0.5 * np.arctan2(s2, c2)
    return np.cos(ang).astype(np.float32), np.sin(ang).astype(np.float32)


def stroke_layer(canvas, source, radius, rng, hmap, fs=0.5, threshold=14.0, min_len=3, max_len=14, jitter=7.0):
    """One pass of the Hertzmann painterly algorithm: strokes that follow the picture's edges, big to small."""
    h, w = source.shape[:2]
    ref = cv2.GaussianBlur(source, (0, 0), fs * radius)
    gray = cv2.cvtColor(ref, cv2.COLOR_BGR2GRAY).astype(np.float32)
    dx, dy = flow_field(gray, radius, rng)
    diff = np.sqrt(((canvas.astype(np.float32) - ref.astype(np.float32)) ** 2).sum(axis=2))
    grid = max(2, radius)
    gh, gw = h // grid, w // grid
    err = cv2.resize(diff, (gw, gh), interpolation=cv2.INTER_AREA)
    ys, xs = np.nonzero(err > threshold)
    order = rng.permutation(len(ys))
    thick = max(2, int(radius * 1.5))
    out = canvas.copy()
    for k in order:
        cy0, cx0 = ys[k] * grid, xs[k] * grid
        block = diff[cy0:cy0 + grid, cx0:cx0 + grid]
        if block.size == 0:
            continue
        by, bx = np.unravel_index(np.argmax(block), block.shape)
        x, y = int(cx0 + bx), int(cy0 + by)
        color = ref[y, x].astype(np.float32) + rng.normal(0, jitter * 0.5, 3) + rng.normal(0, jitter)  # hand-mixed paint: each stroke a little different
        color = np.clip(color, 0, 255)
        pts, lx, ly = [(x, y)], 0.0, 0.0
        for i in range(max_len):
            if not (0 <= x < w and 0 <= y < h):
                break
            if i >= min_len and np.linalg.norm(canvas[y, x].astype(np.float32) - ref[y, x]) < np.linalg.norm(canvas[y, x].astype(np.float32) - color):
                break
            vx, vy = dx[y, x], dy[y, x]
            if lx * vx + ly * vy < 0:
                vx, vy = -vx, -vy
            vx, vy = 0.6 * vx + 0.4 * lx if i else vx, 0.6 * vy + 0.4 * ly if i else vy
            n = np.hypot(vx, vy) or 1.0
            vx, vy = vx / n, vy / n
            lx, ly = vx, vy
            x, y = int(round(x + vx * radius)), int(round(y + vy * radius))
            pts.append((x, y))
        c = tuple(float(v) for v in np.clip(color, 0, 255))
        edge = tuple(float(v) * 0.90 for v in np.clip(color, 0, 255))   # darker rim so each stroke can be seen
        height = float(rng.uniform(0.15, 1.0))                            # this stroke's thickness of paint, for the lighting
        if len(pts) >= 2:
            arr = np.array(pts, np.int32).reshape(-1, 1, 2)
            cv2.polylines(out, [arr], False, edge, thick + 1, cv2.LINE_AA)
            cv2.polylines(out, [arr], False, c, thick, cv2.LINE_AA)
            if radius >= 8:
                cv2.polylines(hmap, [arr], False, height, thick, cv2.LINE_AA)  # only big strokes make raised paint
        cv2.circle(out, pts[0], thick // 2 + 1, edge, -1, cv2.LINE_AA)
        cv2.circle(out, pts[0], thick // 2, c, -1, cv2.LINE_AA)
        if radius >= 8:
            cv2.circle(hmap, pts[0], thick // 2, height, -1, cv2.LINE_AA)
    return out


def paint(img, seed=7, width=1920):
    """Photo (BGR) -> hand-painted look (BGR)."""
    rng = np.random.default_rng(seed)
    h, w = img.shape[:2]
    if w != width:
        img = cv2.resize(img, (width, round(h * width / w)), interpolation=cv2.INTER_AREA if w > width else cv2.INTER_CUBIC)
        h, w = img.shape[:2]
    src = cv2.bilateralFilter(img, 9, 40, 9)                           # flatten fine photo detail first
    src = cv2.pyrMeanShiftFiltering(src, 6, 22)                        # blocks of colour, like mixed paint
    canvas = cv2.GaussianBlur(src, (0, 0), 14)                         # underpainting
    hmap = np.zeros((h, w), np.float32)                                # paint thickness, used for the lighting below
    for radius, thr in ((20, 0.0), (11, 6.0), (6, 8.0), (3, 8.0)):     # big strokes cover everything, finer ones add detail
        canvas = stroke_layer(canvas, src, radius, rng, hmap, threshold=thr, max_len=18 if radius > 6 else 10)
    out = canvas.astype(np.float32)
    # canvas weave + faint brush relief
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    weave = 0.5 + 0.25 * np.sin(xx * 1.9) * np.sin(yy * 1.9) + 0.25 * (_noise(h, w, 3, rng) - 0.5)
    hb = cv2.GaussianBlur(hmap, (0, 0), 1.1)
    relief = 0.7 * cv2.Sobel(hb, cv2.CV_32F, 1, 0, ksize=3) + 0.7 * cv2.Sobel(hb, cv2.CV_32F, 0, 1, ksize=3)  # light from the top left
    out *= (0.95 + 0.10 * weave)[..., None]
    out += np.clip(relief * 22.0, -34, 34)[..., None]
    # warm, slightly richer colour and a soft vignette
    hsv = cv2.cvtColor(np.clip(out, 0, 255).astype(np.uint8), cv2.COLOR_BGR2HSV).astype(np.float32)
    hsv[..., 1] = np.clip(hsv[..., 1] * 1.10, 0, 255)
    out = cv2.cvtColor(hsv.astype(np.uint8), cv2.COLOR_HSV2BGR).astype(np.float32)
    vig = 1.0 - 0.28 * (((xx - w / 2) / (w / 2)) ** 2 + ((yy - h / 2) / (h / 2)) ** 2) / 2
    out *= vig[..., None]
    return np.clip(out, 0, 255).astype(np.uint8)


def safe_name(s):
    return ''.join(ch for ch in s if ch not in '\\/:*?"<>|').strip()


def paint_files(files, out_dir, place, artist):
    out_dir = Path(out_dir).expanduser()
    out_dir.mkdir(parents=True, exist_ok=True)
    made = []
    for i, f in enumerate(files, 1):
        img, year = load(f, max_edge=2400)
        year = year or dt.date.today().year
        base = f'{place} {i:02d}, {artist} ({year})' if place else f'Painting {i:02d}, {artist} ({year})'
        target = out_dir / (safe_name(base) + '.jpg')
        n = 2
        while target.exists():  # never overwrite
            target = out_dir / (safe_name(base) + f' {n}.jpg')
            n += 1
        print(f'painting {f.name} -> {target.name} ...', flush=True)
        cv2.imwrite(str(target), paint(img, seed=i), [cv2.IMWRITE_JPEG_QUALITY, 90])
        made.append(target)
    return made


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('cmd', choices=['pick', 'paint', 'all'])
    ap.add_argument('src', nargs='+')
    ap.add_argument('--count', type=int, default=12)
    ap.add_argument('--min-gap', type=int, default=120, help='seconds: picks must be shot at least this far apart (default 120)')
    ap.add_argument('--out', default=str(DEFAULT_OUT))
    ap.add_argument('--sheet', default='')
    ap.add_argument('--place', default='')
    ap.add_argument('--artist', default='Me', help='name shown in the caption, e.g. "Alex Smith"')
    a = ap.parse_args()
    if a.sheet and Path(a.sheet).expanduser().resolve().parent == Path(a.out).expanduser().resolve():
        sys.exit('Save the contact sheet outside the backgrounds folder, or Brain will show it as a background.')
    if a.cmd in ('pick', 'all'):
        files = pick(a.src[0], a.count, min_gap=a.min_gap)
        if a.sheet and files:
            contact_sheet(files, a.sheet)
            print(f'Contact sheet: {a.sheet}')
        if a.cmd == 'all':
            paint_files(files, a.out, a.place, a.artist)
    else:
        files = [f for s in a.src for f in find_photos(s)]
        paint_files(files, a.out, a.place, a.artist)


if __name__ == '__main__':
    sys.exit(main())
