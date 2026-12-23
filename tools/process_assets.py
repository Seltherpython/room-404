"""Turn raw material scans into game textures.

usage: python3 tools/process_assets.py <raw_dir> <out_dir>
Writes seamless albedo (webp), normal maps and roughness, the ghost cut-outs, and the skyline.
"""
import sys, os
import numpy as np
from PIL import Image, ImageFilter, ImageDraw

RAW, OUT = sys.argv[1], sys.argv[2]
os.makedirs(OUT, exist_ok=True)
rng = np.random.default_rng(404)


def load(n, size=None):
    im = Image.open(f"{RAW}/{n}.jpg").convert("RGB")
    if size:
        im = im.resize(size, Image.LANCZOS)
    return np.asarray(im).astype(np.float32) / 255


def seamless(a, band):
    """Cross-fade a border band with the wrapped image so opposite edges meet."""
    h, w, _ = a.shape
    out = a.copy()
    t = np.linspace(0.5, 0, band)[None, :, None]
    l, r = out[:, :band].copy(), out[:, -band:].copy()
    out[:, :band] = l * (1 - t) + r[:, ::-1] * t
    out[:, -band:] = r * (1 - t[:, ::-1]) + l[:, ::-1] * t[:, ::-1]
    t = np.linspace(0.5, 0, band)[:, None, None]
    u, d = out[:band].copy(), out[-band:].copy()
    out[:band] = u * (1 - t) + d[::-1] * t
    out[-band:] = d * (1 - t[::-1]) + u[::-1] * t[::-1]
    return out


def flatten(a, amount=0.7):
    """Remove large-scale lighting so tiling is not obvious."""
    im = Image.fromarray((a * 255).astype(np.uint8))
    big = np.asarray(im.filter(ImageFilter.GaussianBlur(160))).astype(np.float32) / 255
    mean = a.mean(axis=(0, 1), keepdims=True)
    return np.clip(a * (1 - amount + amount * mean / np.maximum(big, 0.02)), 0, 1)


def lum(a):
    return a @ np.array([0.3, 0.59, 0.11], np.float32)


def blur(x, r):
    return np.asarray(Image.fromarray((np.clip(x, 0, 1) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(r))).astype(np.float32) / 255


def normal(h, s):
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * s
    dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * s
    n = np.dstack([-dx, dy, np.ones_like(h)])
    n /= np.linalg.norm(n, axis=2, keepdims=True)
    return n * 0.5 + 0.5


def save(a, name, q=80, size=None):
    im = Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8))
    if size:
        im = im.resize((size, size) if isinstance(size, int) else size, Image.LANCZOS)
    im.save(f"{OUT}/{name}.webp", quality=q, method=6)


# name: (seam band, normal strength, rough lo, rough hi, invert height)
MATS = {
    "wallpaper": (14, 2.2, 0.72, 0.95),
    "parquet": (6, 4.0, 0.38, 0.8),
    "tile": (4, 3.4, 0.16, 0.55),
    "plaster": (60, 3.0, 0.75, 0.98),
    "wood": (60, 2.4, 0.38, 0.62),
    "fabric": (30, 4.0, 0.9, 1.0),
    "quilt": (6, 3.5, 0.88, 1.0),
}
for n, (band, s, lo, hi) in MATS.items():
    a = seamless(flatten(load(n)), band)
    h = lum(a)
    hp = np.clip(0.5 + (blur(h, 0.8) - blur(h, 14)) * 1.6, 0, 1)
    save(a, n, 78, 1024 if n in ("wallpaper", "parquet", "quilt", "tile") else 512)
    save(normal(hp, s), n + "_n", 82, 512)
    # Babylon ORM layout: G = roughness, B = metallic
    r = np.clip(lo + (hi - lo) * (1 - np.clip((h - h.min()) / (np.ptp(h) + 1e-4), 0, 1)) + (blur(rng.random(h.shape), 6) - .5) * .5, 0.05, 1)
    save(np.dstack([np.ones_like(r), r, np.zeros_like(r)]), n + "_r", 70, 256)

save(load("rug"), "rug", 80, (1024, 683))

# Hue variants of the wallpaper for the bedroom
w = seamless(flatten(load("wallpaper")), 14)
l = lum(w)[..., None]
rose = np.clip(l * np.array([1.12, 0.86, 0.74]) + (w - l) * 0.35, 0, 1)
save(rose, "wallpaper_rose", 78, 1024)


def cutout(name, size, floor, gain):
    a = load(name, size)
    k = np.clip((a.max(axis=2) - floor) * gain, 0, 1)
    h, w = k.shape
    # Keep the solid body opaque where dark hair would otherwise vanish.
    solid = blur(np.clip(k * 3, 0, 1), 10)
    alpha = np.clip(np.maximum(k, solid * 1.25 - 0.2), 0, 1)
    # Black hair on a black ground: outline the head by hand, then let bright strands fray it.
    poly = [(235, 16), (285, 16), (312, 50), (326, 100), (338, 170), (350, 235), (352, 370),
            (166, 370), (168, 235), (180, 170), (196, 100), (208, 46)]
    m = Image.new("L", (w, h), 0)
    ImageDraw.Draw(m).polygon([(x / 519 * w, y / 1178 * h) for x, y in poly], fill=255)
    m = np.asarray(m.filter(ImageFilter.GaussianBlur(5))).astype(np.float32) / 255
    strands = np.clip((a.max(axis=2) - 0.016) * 60, 0, 1)
    alpha = np.maximum(alpha, np.clip(m * 1.15 + (strands - .5) * m * (1 - m) * 3, 0, 1))
    a = np.power(a, 0.6)
    yy, xx = np.mgrid[0:h, 0:w]
    edge = np.clip(np.minimum.reduce([xx, w - 1 - xx, yy, h - 1 - yy]) / (w * 0.06), 0, 1)
    alpha = blur(alpha, 1.2) * edge
    rgba = np.dstack([np.clip(a, 0, 1), alpha])
    Image.fromarray((rgba * 255).astype(np.uint8), "RGBA").save(f"{OUT}/{name}.webp", quality=84, method=6)


g = Image.open(f"{RAW}/ghost_far.jpg").convert("RGB")
W, H = g.size
g.crop((int(W * .14), int(H * .045), int(W * .86), int(H * .965))).save(f"{RAW}/_gf.jpg", quality=96)
os.replace(f"{RAW}/_gf.jpg", f"{RAW}/ghost_body.jpg")
cutout("ghost_body", (512, 1164), 0.055, 7)
im = Image.open(f"{RAW}/ghost_near.jpg").convert("RGB")
im.resize((832, 1248)).save(f"{OUT}/ghost_near.webp", quality=80, method=6)


# Skyline: layered rooftops in rain, mostly dark
def skyline():
    W, H = 1536, 768
    base = np.zeros((H, W, 3), np.float32)
    y = np.linspace(0, 1, H)[:, None]
    top, low = np.array([.035, .05, .085]), np.array([.12, .145, .19])
    base[:] = top + (low - top) * np.clip(y * 1.5, 0, 1)[..., None]
    cloud = sum(blur(np.kron(rng.random((H // s + 1, W // s + 1)), np.ones((s, s)))[:H, :W], s * .9) / 3 for s in (140, 70, 36))
    base *= (.55 + cloud[..., None] * .95)
    im = Image.fromarray((base * 255).astype(np.uint8))
    for layer in range(4):
        shade = [(46, 56, 74), (30, 37, 50), (18, 23, 32), (9, 11, 16)][layer]
        base_y = [330, 395, 480, 600][layer]
        d = ImageDraw.Draw(im)
        x = -20
        while x < W:
            bw = int(rng.integers(46, 120) * (1 + layer * .45))
            bh = int(rng.integers(20, 150) * (1 + layer * .15))
            t = base_y - bh
            d.rectangle([x, t, x + bw, H], fill=shade)
            if rng.random() < .55:
                tx = x + int(rng.integers(4, max(5, bw - 30)))
                d.rectangle([tx, t - 20 - layer * 5, tx + 20 + layer * 6, t], fill=shade)
                d.line([tx + 2, t - 20, tx + 2, t], fill=shade, width=2)
            if rng.random() < .35:
                ax = x + bw // 2
                d.line([ax, t - 46 - layer * 8, ax, t], fill=shade, width=2)
                d.line([ax - 12, t - 38, ax + 12, t - 38], fill=shade, width=1)
            sz = 4 + layer * 3
            for wy in range(t + 10, H, 16 + layer * 9):
                for wx in range(x + 7, x + bw - sz - 4, 14 + layer * 8):
                    if rng.random() < .045:
                        c = [(238, 184, 102), (255, 214, 150), (176, 206, 214)][int(rng.choice(3, p=[.6, .28, .12]))]
                        f = .5 + rng.random() * .5
                        d.rectangle([wx, wy, wx + sz, wy + int(sz * 1.4)], fill=tuple(int(v * f) for v in c))
            x += bw + int(rng.integers(-6, 14))
        im = im.filter(ImageFilter.GaussianBlur(2.4 - layer * .55))
        a = np.asarray(im).astype(np.float32) / 255
        haze = np.array([.105, .13, .175]) * (3 - layer) * .09
        im = Image.fromarray((np.clip(a * (1 - (3 - layer) * .06) + haze, 0, 1) * 255).astype(np.uint8))
    d = ImageDraw.Draw(im)  # minaret and wires
    a = np.asarray(im).astype(np.float32) / 255
    glow = blur(np.clip(lum(a) - .5, 0, 1) * 3, 9)
    a += glow[..., None] * np.array([1, .72, .38]) * .7
    out = Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8))
    d = ImageDraw.Draw(out)
    for k in range(5):
        y0, y1, sag = rng.integers(330, 560), rng.integers(330, 560), rng.integers(30, 90)
        pts = [(x, y0 + (y1 - y0) * x / W + sag * np.sin(np.pi * x / W)) for x in range(0, W + 1, 24)]
        d.line(pts, fill=(7, 9, 13), width=2)
    out.save(f"{OUT}/skyline.webp", quality=78, method=6)


skyline()

# Radial soft dot for motes, glows and contact shadows
yy, xx = np.mgrid[0:128, 0:128]
r = np.hypot(xx - 63.5, yy - 63.5) / 63.5
al = np.clip(1 - r, 0, 1) ** 2
Image.fromarray((np.dstack([np.ones((128, 128, 3)), al]) * 255).astype(np.uint8), "RGBA").save(f"{OUT}/dot.webp", lossless=True)
print({f: os.path.getsize(f"{OUT}/{f}") // 1024 for f in sorted(os.listdir(OUT))})
