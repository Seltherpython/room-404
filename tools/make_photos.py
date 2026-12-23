"""Noor's photographs that are painted rather than shot in the 3D flat: kites, rain bokeh, chai stall, the cat, the mirror."""
import sys, numpy as np
from PIL import Image, ImageDraw, ImageFilter
OUT = sys.argv[1]; TEX = sys.argv[2]
rng = np.random.default_rng(14)
W, H = 900, 640
def film(im, warm=(1.04, 1, .92), grain=.045, fade=.06, vig=.5, leak=False):
    a = np.asarray(im.convert('RGB').resize((W, H))).astype(np.float32) / 255
    a = a * (1 - fade) + fade * np.array([.95, .82, .66]); a *= np.array(warm)
    n = rng.normal(0, grain, (H, W, 1)); a += np.asarray(Image.fromarray(((n[..., 0] + .5).clip(0, 1) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(.7))).astype(np.float32)[..., None] / 255 - .5
    y, x = np.mgrid[0:H, 0:W]; r = ((x / W - .5) ** 2 + (y / H - .5) ** 2) * 2; a *= (1 - vig * r)[..., None]
    if leak: a += (np.clip(1 - np.hypot((x - W) / 260, y / 420), 0, 1) ** 1.6)[..., None] * np.array([.8, .32, .1])
    return Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8))
def grad(stops):
    y = np.linspace(0, 1, H); cs = np.array([c for _, c in stops], float); ps = [p for p, _ in stops]
    return Image.fromarray(np.repeat(np.stack([np.interp(y, ps, cs[:, k]) for k in range(3)], 1)[:, None], W, 1).astype(np.uint8))
def bokeh(im, n, cols, rmin, rmax, yr=(0, H), al=(40, 120)):
    lay = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    for _ in range(n):
        l = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(l); r = rng.uniform(rmin, rmax); x, y = rng.uniform(0, W), rng.uniform(*yr); c = cols[rng.integers(len(cols))]; a = int(rng.uniform(*al))
        d.ellipse([x - r, y - r, x + r, y + r], fill=c + (a,), outline=c + (min(255, a + 50),), width=2); lay = Image.alpha_composite(lay, l)
    return Image.alpha_composite(im.convert('RGBA'), lay.filter(ImageFilter.GaussianBlur(1.6)))
def save(im, n): im.convert('RGB').save(f'{OUT}/{n}.webp', quality=82, method=6)

# Two sisters and a kite at sunset, in silhouette
im = grad([(0, (96, 92, 130)), (.35, (214, 138, 104)), (.62, (246, 186, 112)), (.8, (120, 74, 62)), (1, (30, 22, 26))]); d = ImageDraw.Draw(im)
sun = Image.new('RGBA', (W, H), (0, 0, 0, 0)); ImageDraw.Draw(sun).ellipse([560, 300, 690, 430], fill=(255, 232, 178, 255)); im = Image.alpha_composite(im.convert('RGBA'), sun.filter(ImageFilter.GaussianBlur(34))); im = Image.alpha_composite(im, sun.filter(ImageFilter.GaussianBlur(3))); d = ImageDraw.Draw(im)
x = 0
while x < W: w = int(rng.integers(40, 110)); h = int(rng.integers(20, 90)); d.rectangle([x, 470 - h, x + w, H], fill=(78, 48, 48)); x += w
im = im.filter(ImageFilter.GaussianBlur(2.5)); d = ImageDraw.Draw(im); K = (22, 15, 19)
d.rectangle([0, 540, W, H], fill=K); d.rectangle([0, 520, W, 528], fill=K); [d.rectangle([k, 520, k + 4, 545], fill=K) for k in range(0, W, 46)]
def girl(x, y, s, arm, hair):
    d.ellipse([x - 15 * s, y - 170 * s, x + 15 * s, y - 136 * s], fill=K); d.polygon([(x - 13 * s, y - 160 * s), (x + 13 * s, y - 158 * s), (x + 17 * s, y - 138 * s), (x + hair * s, y - 92 * s), (x + hair * .6 * s, y - 84 * s), (x - 12 * s, y - 128 * s)], fill=K)
    d.polygon([(x - 17 * s, y - 132 * s), (x + 17 * s, y - 132 * s), (x + 22 * s, y - 80 * s), (x + 33 * s, y - 26 * s), (x - 31 * s, y - 26 * s), (x - 20 * s, y - 80 * s)], fill=K); d.polygon([(x - 20 * s, y - 30 * s), (x - 3 * s, y - 30 * s), (x - 6 * s, y + 6), (x - 17 * s, y + 6)], fill=K); d.polygon([(x + 4 * s, y - 30 * s), (x + 22 * s, y - 30 * s), (x + 17 * s, y + 6), (x + 6 * s, y + 6)], fill=K)
    for ex, ey in arm: d.line([(x, y - 122 * s), ((x + ex) / 2 - 6, (y - 122 * s + ey) / 2 + 12), (ex, ey)], fill=K, width=int(10 * s), joint='curve')
girl(300, 545, 1.5, [(372, 306), (352, 340)], 62); girl(415, 545, 1.22, [(372, 398), (462, 352)], 56)
d.line([(372, 306), (520, 214), (660, 128), (735, 96)], fill=(60, 40, 44), width=2); d.polygon([(735, 48), (778, 92), (742, 146), (700, 98)], fill=(186, 42, 34)); d.line([(735, 48), (742, 146)], fill=(90, 20, 18), width=2); d.line([(742, 146), (728, 184), (748, 214), (730, 250)], fill=(186, 42, 34), width=4)
save(film(im, leak=True), 'kite')

# Rain on glass with traffic lights beyond
C = [(255, 176, 84), (255, 92, 62), (255, 214, 150), (110, 180, 220), (240, 70, 60)]
im = bokeh(grad([(0, (14, 20, 34)), (.6, (34, 34, 50)), (1, (16, 16, 24))]), 62, C, 14, 50, (150, 560)); im = im.filter(ImageFilter.GaussianBlur(2)); d = ImageDraw.Draw(im)
for _ in range(330):
    x, y, r = rng.uniform(0, W), rng.uniform(0, H), rng.uniform(1.2, 6); d.ellipse([x - r, y - r, x + r, y + r * 1.25], fill=(26, 30, 42)); d.ellipse([x - r * .5, y - r * .75, x + r * .2, y - r * .1], fill=(232, 212, 180))
for _ in range(16):
    x, y, l = rng.uniform(0, W), rng.uniform(0, H * .6), rng.uniform(60, 260); d.line([(x, y), (x + rng.uniform(-6, 6), y + l)], fill=(120, 112, 110, 150), width=3)
save(film(im.filter(ImageFilter.GaussianBlur(.8)), (1, .98, 1.02), .06), 'rain')

# Chai stall: one bulb, steam, a man pouring
im = bokeh(grad([(0, (12, 14, 24)), (.7, (30, 24, 26)), (1, (20, 14, 12))]), 26, C, 10, 34, (120, 400), (24, 70)); g = Image.new('RGBA', (W, H), (0, 0, 0, 0)); ImageDraw.Draw(g).ellipse([330, 60, 640, 460], fill=(255, 176, 86, 130)); im = Image.alpha_composite(im, g.filter(ImageFilter.GaussianBlur(70))); d = ImageDraw.Draw(im); K = (20, 13, 11)
d.polygon([(190, 120), (770, 96), (800, 150), (170, 172)], fill=(48, 28, 22)); d.rectangle([205, 160, 216, 560], fill=K); d.rectangle([752, 140, 764, 560], fill=K); d.rectangle([170, 420, 800, 575], fill=(38, 23, 18)); d.rectangle([160, 408, 810, 424], fill=(92, 58, 36)); d.line([(480, 120), (480, 190)], fill=K, width=3); d.ellipse([466, 188, 494, 224], fill=(255, 240, 200))
d.ellipse([566, 236, 626, 306], fill=K); d.polygon([(540, 316), (652, 312), (676, 412), (524, 412)], fill=K); d.line([(560, 336), (500, 330), (440, 286)], fill=K, width=24, joint='curve'); d.ellipse([398, 262, 446, 308], fill=(120, 78, 44)); d.line([(402, 296), (384, 400)], fill=(214, 150, 92), width=4); d.rectangle([370, 392, 396, 412], fill=(150, 104, 64)); d.ellipse([250, 340, 350, 412], fill=(74, 48, 32)); d.rectangle([290, 326, 310, 344], fill=(74, 48, 32))
st = Image.new('RGBA', (W, H), (0, 0, 0, 0)); s = ImageDraw.Draw(st); [s.ellipse([290 + 26 * np.sin(k * .5) - 14 - k, 330 - k * 11, 290 + 26 * np.sin(k * .5) + 14 + k, 352 - k * 11], fill=(255, 224, 186, 40)) for k in range(22)]; im = Image.alpha_composite(im, st.filter(ImageFilter.GaussianBlur(9))); d = ImageDraw.Draw(im)
for _ in range(240): x, y = rng.uniform(0, W), rng.uniform(0, H); d.line([(x, y), (x - 3, y + rng.uniform(8, 24))], fill=(150, 140, 140), width=1)
ref = im.crop((0, 300, W, 575)).transpose(Image.FLIP_TOP_BOTTOM).resize((W, 65)).filter(ImageFilter.GaussianBlur(5)); im.paste(ref, (0, 575)); save(film(im.filter(ImageFilter.GaussianBlur(.9)), (1.06, .98, .9), .06), 'street')

# Mango the ginger cat on the windowsill
im = bokeh(grad([(0, (40, 50, 74)), (.7, (74, 70, 84)), (1, (40, 34, 40))]), 34, C, 14, 44, (60, 420), (30, 90)).filter(ImageFilter.GaussianBlur(3)); d = ImageDraw.Draw(im); d.rectangle([0, 520, W, H], fill=(70, 50, 40)); d.rectangle([0, 512, W, 524], fill=(140, 104, 78)); d.rectangle([640, 0, 664, 520], fill=(58, 42, 36))
O, D2, L, B = (206, 122, 52), (156, 82, 32), (238, 214, 184), (60, 36, 24)
d.ellipse([318, 290, 522, 540], fill=O); d.polygon([(500, 500), (640, 516), (690, 480), (704, 440), (722, 448), (712, 500), (650, 540), (480, 540)], fill=O); d.ellipse([352, 380, 470, 540], fill=L); d.ellipse([300, 150, 500, 330], fill=O); d.polygon([(312, 200), (318, 104), (386, 166)], fill=O); d.polygon([(488, 200), (482, 104), (414, 166)], fill=O); d.polygon([(326, 182), (328, 128), (366, 162)], fill=(196, 134, 118)); d.polygon([(474, 182), (472, 128), (434, 162)], fill=(196, 134, 118))
for k in (-1, 0, 1): d.line([(400 + k * 22, 158), (400 + k * 15, 196)], fill=D2, width=8)
for s in (-1, 1):
    for k in range(3): d.line([(400 + s * 98, 226 + k * 17), (400 + s * 66, 232 + k * 13)], fill=D2, width=6)
    d.ellipse([400 + s * 42 - 23, 212, 400 + s * 42 + 23, 258], fill=(206, 196, 92)); d.ellipse([400 + s * 42 - 13, 216, 400 + s * 42 + 13, 256], fill=(16, 12, 10)); d.ellipse([400 + s * 42 - 6, 222, 400 + s * 42 + 1, 230], fill=(255, 250, 236)); d.ellipse([400 + s * 38 - 20, 490, 400 + s * 38 + 20, 532], fill=L)
d.ellipse([360, 254, 440, 314], fill=L); d.polygon([(390, 264), (410, 264), (400, 278)], fill=(196, 110, 100)); d.line([(400, 278), (400, 290)], fill=B, width=3); d.arc([382, 278, 401, 298], 20, 160, fill=B, width=3); d.arc([399, 278, 418, 298], 20, 160, fill=B, width=3)
for s in (-1, 1): [d.line([(400 + s * 30, 282 + k * 6), (400 + s * 108, 268 + k * 14)], fill=(246, 232, 214), width=1) for k in range(3)]
for k in range(5): d.arc([330 - k * 2, 340 + k * 30, 400, 420 + k * 30], 150, 260, fill=D2, width=8)
save(film(im.filter(ImageFilter.GaussianBlur(1.5)), (1.05, 1, .9), .06), 'cat')

# Mirror self-portrait: the flash hides her face
g = Image.open(f'{TEX}/ghost_body.webp').convert('RGBA'); g = g.crop((20, 0, 492, 560)).resize((440, 522)); a = np.asarray(g).astype(np.float32) / 255; a[..., :3] = np.clip(a[..., :3] ** .75 * np.array([1.3, 1.12, .92]), 0, 1); g = Image.fromarray((a * 255).astype(np.uint8), 'RGBA')
t = Image.open(f'{TEX}/tile.webp').convert('RGB').resize((640, 640)); im = Image.new('RGB', (W, H)); im.paste(t, (0, 0)); im.paste(t, (640, 0)); im = im.filter(ImageFilter.GaussianBlur(3)); im = Image.fromarray((np.asarray(im) * .5).astype(np.uint8)).convert('RGBA'); im.alpha_composite(g, (230, 140)); d = ImageDraw.Draw(im)
d.line([(330, 470), (372, 372), (420, 316)], fill=(214, 200, 176), width=34, joint='curve'); d.line([(572, 470), (530, 372), (486, 316)], fill=(214, 200, 176), width=34, joint='curve'); d.rounded_rectangle([390, 236, 516, 318], 8, fill=(24, 22, 22)); d.rectangle([390, 236, 516, 254], fill=(150, 150, 146)); d.ellipse([424, 250, 486, 312], fill=(12, 12, 14)); d.ellipse([440, 266, 470, 296], fill=(50, 58, 80))
f = Image.new('RGBA', (W, H), (0, 0, 0, 0)); fd = ImageDraw.Draw(f); fd.ellipse([400, 150, 540, 290], fill=(255, 250, 238, 255)); f1 = f.filter(ImageFilter.GaussianBlur(46)); f = Image.new('RGBA', (W, H), (0, 0, 0, 0)); fd = ImageDraw.Draw(f); fd.ellipse([452, 196, 496, 240], fill=(255, 255, 250, 255)); [fd.line([(474, 218), (474 + np.cos(k * .524) * 190, 218 + np.sin(k * .524) * 190)], fill=(255, 250, 238, 130), width=3) for k in range(12)]; im = Image.alpha_composite(Image.alpha_composite(im, f1), f.filter(ImageFilter.GaussianBlur(4)))
save(film(im, (1.05, 1, .9), .06, .1), 'self')
for n in ('jasmine', 'hall', 'desk', 'kitchen', 'bed', 'last'):  # placeholders until shot in-engine
    import os
    if not os.path.exists(f'{OUT}/{n}.webp'): save(grad([(0, (90, 90, 80)), (1, (50, 40, 40))]), n)
