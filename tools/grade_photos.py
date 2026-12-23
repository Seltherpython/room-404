"""Turns raw frames from tools/shoot_photos.mjs into Noor's photographs, and paints the five taken outside the flat.
Usage: python3 tools/grade_photos.py .cache/photos public/photos public/tex"""
import sys, math, random
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageChops
RAW, OUT, TEX = sys.argv[1:4]
W, H, S = 900, 640, 2
rng = np.random.default_rng(404); random.seed(404)

def arr(im): return np.asarray(im.convert('RGB'), np.float32) / 255
def img(a): return Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8))
def blur(im, r): return im.filter(ImageFilter.GaussianBlur(r))
def grade(a, warm=(1, 1, 1), lift=0.03, gamma=1.0, contrast=1.0, grain=0.05, vig=0.45, sat=1.0, soft=0.7, halo=0.12):
    im = blur(img(a), soft); a = arr(im); h = arr(blur(im, 16)); a = 1 - (1 - a) * (1 - h * halo)
    a = np.clip(a, 0, 1) ** gamma; a = (a - 0.5) * contrast + 0.5
    l = a.mean(2, keepdims=True); a = l + (a - l) * sat; a = a * np.array(warm, np.float32); a = lift + a * (1 - lift)
    hh, ww = a.shape[:2]; y, x = np.mgrid[0:hh, 0:ww]; d = np.hypot((x / ww - .5) * 1.15, (y / hh - .5)); a *= (1 - vig * np.clip(d - .18, 0, 1) ** 1.5 * 2)[..., None]
    n = rng.normal(0, 1, (hh // 2 + 1, ww // 2 + 1, 1)).repeat(2, 0).repeat(2, 1)[:hh, :ww] * .6 + rng.normal(0, 1, (hh, ww, 1)) * .6
    a += n * grain * (0.35 + 0.65 * (1 - np.abs(a.mean(2, keepdims=True) * 2 - 1))); return a
def save(a, n, q=84): img(a).resize((W, H), Image.LANCZOS).save(f'{OUT}/{n}.webp', quality=q, method=6); print(n)
def raw(n): return arr(Image.open(f'{RAW}/{n}.png').convert('RGB').resize((W, H), Image.LANCZOS))

def spline(pts, n=14, closed=True):
    P = [np.array(p, float) for p in pts]; out = []; m = len(P)
    for i in range(m if closed else m - 1):
        a, b, c, d = (P[(i - 1) % m], P[i], P[(i + 1) % m], P[(i + 2) % m]) if closed else (P[max(0, i - 1)], P[i], P[i + 1], P[min(m - 1, i + 2)])
        for k in range(n):
            t = k / n; out.append(tuple(.5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t ** 3)))
    return out
def shape(polys, fur=0, size=(W * S, H * S)):
    m = Image.new('L', size, 0); d = ImageDraw.Draw(m)
    for p in polys:
        d.polygon(p, fill=255)
        if fur:
            c = np.mean(p, 0)
            for k in range(0, len(p), 1):
                x, y = p[k]; a = math.atan2(y - c[1], x - c[0]) + random.uniform(-.5, .5); l = random.uniform(.3, 1) * fur; d.line([x, y, x + math.cos(a) * l, y + math.sin(a) * l + l * .3], fill=random.randint(120, 255), width=2)
    return m
def bokeh(n, area, sizes, pal, glow=1.0, blades=False):
    a = np.zeros((H * S, W * S, 3), np.float32); x0, y0, x1, y1 = [v * S for v in area]
    for _ in range(n):
        r = random.uniform(*sizes) * S; x, y = random.uniform(x0, x1), random.uniform(y0, y1); c = np.array(random.choice(pal), np.float32) * random.uniform(.15, 1) ** 1.6 * glow; R = int(r + 4); X, Y = int(x), int(y)
        xa, xb, ya, yb = max(0, X - R), min(W * S, X + R), max(0, Y - R), min(H * S, Y + R)
        if xa >= xb or ya >= yb: continue
        yy, xx = np.mgrid[ya:yb, xa:xb]; d = np.hypot(xx - x, yy - y) / r; k = np.clip((1 - d) * r / 3, 0, 1) * (.72 + .28 * np.clip(d, 0, 1) ** 6); a[ya:yb, xa:xb] += k[..., None] * c
    return a
def comp(bg, mask, col, edge=0, rim=None, shift=(0, 0)):
    m = np.asarray(blur(mask, .8) if edge == 0 else blur(mask, edge), np.float32)[..., None] / 255; c = np.array(col, np.float32); f = np.broadcast_to(c, bg.shape).copy()
    if rim is not None:
        s = np.asarray(blur(ImageChops.offset(mask, *shift), 5), np.float32)[..., None] / 255; f += np.clip(m - s, 0, 1) * np.array(rim, np.float32)
    return bg * (1 - m) + f * m
def P(pts, x, y, k): return [((x + a * k) * S, (y + b * k) * S) for a, b in pts]
CITY = [(1, .72, .35), (1, .55, .25), (1, .86, .6), (.55, .75, 1), (1, .3, .2), (.6, 1, .75)]

# ── from the flat ──
j = Image.open(f'{RAW}/jasmine.png').convert('RGBA').resize((W, H), Image.LANCZOS); y, x = np.mgrid[0:H, 0:W]
bg = np.stack([.62 + .3 * x / W - .25 * y / H, .55 + .16 * x / W - .16 * y / H, .36 + .02 * x / W - .06 * y / H], 2).astype(np.float32)
b2 = bokeh(120, (0, 0, W, H * .75), (14, 46), [(1, .85, .5), (.7, .85, .35), (1, .7, .35)], .35)[::S, ::S]; bg = arr(blur(img(bg * .8 + b2), 5))
al = np.asarray(j)[..., 3:4].astype(np.float32) / 255; rgb = np.asarray(j)[..., :3].astype(np.float32) / 255; save(grade(bg * (1 - al) + rgb * al, warm=(1.06, .99, .84), lift=.07, contrast=.95, grain=.05, sat=.92), 'jasmine')
save(grade(raw('hall') * 2.4, warm=(.95, 1, 1.02), lift=.02, grain=.11, sat=.45, vig=.6), 'hall')
save(grade(raw('desk') * 1.15, warm=(1.04, 1, .92), grain=.05), 'desk'); save(grade(raw('kitchen') * 1.5, warm=(.95, 1, 1), grain=.07, sat=.8), 'kitchen'); save(grade(raw('bed') * 1.15, warm=(1.05, .98, .9), grain=.05), 'bed'); save(grade(raw('last') * 1.1, grain=.06, sat=.85, vig=.55), 'last')

# ── the kite: two sisters on the roof at sunset ──
yy = np.linspace(0, 1, H * S)[:, None, None]; sky = np.array([.22, .24, .42]) * (1 - yy) ** 1.3 + np.array([1.25, .58, .22]) * np.clip(yy * 1.45, 0, 1) ** 1.7; a = np.broadcast_to(sky, (H * S, W * S, 3)).astype(np.float32).copy()
Y, X = np.mgrid[0:H * S, 0:W * S]; sx, sy = 640 * S, 392 * S; d = np.hypot(X - sx, Y - sy); a += (np.exp(-(d / (34 * S)) ** 4) * 1.6 + np.exp(-d / (120 * S)) * .75)[..., None] * np.array([1, .72, .34])
noise = np.asarray(Image.fromarray((rng.random((9, 14)) * 255).astype(np.uint8)).resize((W * S, H * S), Image.BICUBIC), np.float32) / 255; a += ((noise - .5) * .16 * np.clip(1 - np.abs(Y / (H * S) - .45) * 2.4, 0, 1))[..., None] * np.array([1.2, .7, .5])
for lay, (base, hh, col, bl) in enumerate([(430, 46, (.62, .3, .2), 3), (462, 62, (.33, .16, .13), 1.6)]):
    m = Image.new('L', (W * S, H * S), 0); dr = ImageDraw.Draw(m); x0 = -20
    while x0 < W + 20:
        w = random.uniform(24, 92); h = random.uniform(.15, 1) * hh; dr.rectangle([x0 * S, (base - h) * S, (x0 + w) * S, H * S], fill=255)
        if random.random() < .45: q = x0 + random.uniform(4, w - 8); dr.rectangle([q * S, (base - h - 12) * S, (q + 13) * S, (base - h) * S], fill=255)
        if random.random() < .5: q = x0 + random.uniform(3, w - 3); dr.line([q * S, (base - h - 24) * S, q * S, (base - h) * S], fill=255, width=2)
        x0 += w + random.uniform(-6, 4)
    if lay == 0: dr.rectangle([246 * S, 330 * S, 254 * S, 470 * S], fill=255); dr.ellipse([240 * S, 322 * S, 260 * S, 340 * S], fill=255)
    a = comp(a, m, col, bl)
girl = lambda arm: [[(-.07, -1.0), (0, -1.055), (.075, -1.0), (.085, -.92), (.05, -.86), (.13, -.80), (.15, -.62), (.12, -.5), (.2, -.2), (.17, -.17), (-.19, -.17), (-.21, -.22), (-.12, -.5), (-.14, -.64), (-.12, -.79), (-.05, -.86), (-.085, -.92)], [(-.09, -.2), (-.02, -.2), (-.03, 0), (-.08, .01)], [(.03, -.2), (.1, -.2), (.09, .01), (.035, 0)]] + arm
big = girl([[(.09, -.8), (.2, -.92), (.31, -1.08), (.345, -1.1), (.34, -1.05), (.24, -.86), (.13, -.7)], [(-.1, -.78), (-.2, -.66), (-.28, -.54), (-.44, -.5), (-.56, -.58), (-.42, -.44), (-.26, -.42), (-.12, -.56)]])
small = girl([[(.08, -.79), (.2, -.86), (.27, -.98), (.3, -.97), (.26, -.82), (.12, -.69)], [(-.1, -.79), (-.2, -.86), (-.26, -.99), (-.29, -.97), (-.25, -.81), (-.12, -.69)]])
m = shape([spline(P(q, 338, 552, 205)) for q in big] + [spline(P(q, 452, 552, 148)) for q in small]); dr = ImageDraw.Draw(m); dr.rectangle([0, 520 * S, W * S, H * S], fill=255)
for q in range(-10, W, 46): dr.rectangle([q * S, 508 * S, (q + 18) * S, 522 * S], fill=0)
a = comp(a, m, (.05, .032, .035), 0, (.75, .36, .14), (-7, 5))
kx, ky = 742 * S, 96 * S; line = spline([(409 * S, 328 * S), (540 * S, 262 * S), (660 * S, 168 * S), (kx, ky + 8)], 40, False); t = Image.new('L', (W * S, H * S), 0); dr = ImageDraw.Draw(t); dr.line(line, fill=165, width=2); a = comp(a, t, (.12, .05, .05), .6)
k = Image.new('L', (W * S, H * S), 0); dr = ImageDraw.Draw(k); dr.polygon([(kx - 6, ky - 62), (kx + 54, ky + 2), (kx + 10, ky + 62), (kx - 50, ky - 6)], fill=255); dr.line(spline([(kx + 10, ky + 62), (kx + 34, ky + 100), (kx + 6, ky + 136), (kx + 30, ky + 176)], 14, False), fill=220, width=7); a = comp(a, blur(k, 1.2), (.86, .1, .07), 1.6)
save(grade(a, warm=(1.04, .96, .86), lift=.07, contrast=.95, grain=.055, vig=.5, soft=1.5, halo=.28), 'kite')

# ── Mango, from behind, about to do it ──
a = np.zeros((H * S, W * S, 3), np.float32) + np.array([.035, .045, .085]) + (np.linspace(.0, .08, H * S)[:, None, None] * np.array([1.4, .8, .5])); a += bokeh(170, (-20, 120, W + 20, 420), (7, 26), CITY, .85) + bokeh(26, (-20, 40, W + 20, 430), (22, 44), CITY, .4)
dr0 = Image.new('L', (W * S, H * S), 0); dr = ImageDraw.Draw(dr0); dr.rectangle([0, 498 * S, W * S, H * S], fill=255); dr.rectangle([690 * S, 0, 716 * S, H * S], fill=255); a = comp(a, dr0, (.05, .035, .03), 2.4, (.3, .18, .09), (0, 7))
body = [(-.06, -.62), (-.17, -.5), (-.235, -.3), (-.27, -.1), (-.235, .02), (0, .035), (.235, .02), (.27, -.1), (.235, -.3), (.165, -.5), (.06, -.62)]
head = [(-.02, -.88), (-.095, -.875), (-.125, -.93), (-.165, -1.03), (-.185, -.93), (-.2, -.78), (-.185, -.67), (-.1, -.59), (0, -.575), (.1, -.59), (.185, -.67), (.2, -.78), (.185, -.93), (.165, -1.03), (.125, -.93), (.095, -.875)]
tail = [(.18, -.03), (.36, -.035), (.52, .0), (.62, .09), (.63, .22), (.585, .32), (.55, .3), (.575, .2), (.555, .11), (.48, .055), (.34, .035), (.16, .04)]; paw = [(-.2, -.36), (-.3, -.33), (-.42, -.31), (-.475, -.27), (-.45, -.225), (-.4, -.235), (-.28, -.24), (-.17, -.24)]
m = shape([spline(P(q, 470, 492, 330)) for q in (body, head, tail, paw)], 7); a = comp(a, m, (.055, .032, .022), 1.1, (.95, .46, .16), (9, 12))
mg = Image.new('L', (W * S, H * S), 0); d2 = ImageDraw.Draw(mg); d2.rounded_rectangle([-34 * S, -40 * S, 34 * S, 40 * S], 6 * S, fill=255); mug = Image.new('L', (120 * S, 120 * S), 0); d2 = ImageDraw.Draw(mug); d2.rounded_rectangle([34 * S, 26 * S, 88 * S, 92 * S], 5 * S, fill=255); d2.arc([12 * S, 38 * S, 48 * S, 78 * S], 80, 280, fill=255, width=6 * S); mug = mug.rotate(13, resample=Image.BICUBIC); mg = Image.new('L', (W * S, H * S), 0); mg.paste(mug, (232 * S, 394 * S)); a = comp(a, mg, (.1, .15, .15), 1.1, (.5, .6, .6), (-8, 8))
save(grade(a, lift=.035, grain=.09, vig=.5, soft=1.3, halo=.3), 'cat')

# ── tea stall at 2 a.m., hand-held and a little out of focus ──
a = np.zeros((H * S, W * S, 3), np.float32) + np.array([.02, .024, .04]); a += bokeh(80, (-20, 150, W + 20, 380), (6, 22), CITY, .5)
bx, by = 470 * S, 236 * S; d = np.hypot((X - bx), (Y - by) * .9); warm = np.array([1, .62, .27]); a += (np.exp(-d / (105 * S)) * 1.1)[..., None] * warm
def rect(q, c, bl=2, rim=None, sh=(0, 0)):
    global a
    m = Image.new('L', (W * S, H * S), 0); ImageDraw.Draw(m).polygon([(u * S, v * S) for u, v in q], fill=255); a = comp(a, m, c, bl, rim, sh)
rect([(210, 196), (716, 176), (748, 226), (186, 246)], (.17, .07, .04), 3, (.55, .28, .1), (0, -9)); rect([(238, 240), (250, 240), (250, 470), (238, 470)], (.06, .035, .025), 2.5, (.5, .28, .12), (-6, 0)); rect([(694, 226), (706, 226), (706, 470), (694, 470)], (.06, .035, .025), 2.5, (.5, .28, .12), (6, 0))
for q in range(5): rect([(270 + q * 26, 296), (288 + q * 26, 296), (288 + q * 26, 336), (270 + q * 26, 336)], random.choice([(.42, .2, .07), (.3, .1, .05), (.2, .22, .12)]), 2.4, (.7, .4, .15), (-6, 6))
rect([(256, 336), (412, 336), (412, 342), (256, 342)], (.2, .1, .05), 2)
man = [[(-.05, -.99), (.02, -1.05), (.09, -.99), (.1, -.9), (.06, -.83), (.16, -.77), (.25, -.68), (.29, -.4), (.3, 0), (-.22, 0), (-.21, -.4), (-.2, -.68), (-.11, -.77), (-.02, -.83), (-.07, -.9)], [(-.15, -.72), (-.3, -.72), (-.43, -.86), (-.49, -.9), (-.5, -.85), (-.4, -.68), (-.3, -.58), (-.13, -.55)], [(.2, -.66), (.1, -.5), (-.08, -.4), (-.28, -.4), (-.29, -.35), (-.08, -.31), (.16, -.36), (.29, -.5)]]
m = shape([spline(P(q, 560, 482, 246)) for q in man]); a = comp(a, m, (.06, .034, .025), 2.6, (1.05, .58, .24), (12, 8))
rect([(424, 264), (438, 258), (446, 276), (432, 282)], (.45, .4, .34), 1.6, (.8, .6, .3), (5, 5)); rect([(476, 372), (504, 372), (500, 402), (480, 402)], (.5, .3, .15), 1.8, (.9, .6, .3), (5, 5))
t = Image.new('L', (W * S, H * S), 0); ImageDraw.Draw(t).line(spline([(432 * S, 280 * S), (452 * S, 318 * S), (488 * S, 374 * S)], 16, False), fill=235, width=7); a = comp(a, t, (.95, .62, .3), 1.8)
rect([(176, 448), (764, 448), (764, 640), (176, 640)], (.095, .045, .03), 2.4, (.8, .42, .17), (0, 10)); rect([(300, 400), (366, 400), (378, 448), (290, 448)], (.16, .13, .11), 2, (.9, .6, .3), (-8, 8))
st = Image.new('L', (W * S, H * S), 0); dr = ImageDraw.Draw(st)
for q in range(26): u = random.uniform(0, 1); r = 10 + 46 * u; cx_, cy_ = 336 + math.sin(u * 5) * 26 * u + random.uniform(-8, 8), 398 - 190 * u; dr.ellipse([(cx_ - r) * S, (cy_ - r * .8) * S, (cx_ + r) * S, (cy_ + r * .8) * S], fill=int(34 * (1 - u) + 8))
a += (np.asarray(blur(st, 26), np.float32) / 255)[..., None] * np.array([1.5, 1.1, .7]); d = np.hypot(X - bx, Y - by); a += (np.exp(-(d / (13 * S)) ** 2) * 3 + np.exp(-d / (30 * S)) * .7)[..., None] * np.array([1, .82, .55]); ImageDraw
g = blur(img(a), 3.2); shake = arr(g) * .5 + arr(ImageChops.offset(g, 7, 3)) * .3 + arr(ImageChops.offset(g, 13, 6)) * .2; save(grade(shake, lift=.03, grain=.1, vig=.55, soft=.8, halo=.35), 'street')

# ── monsoon through the balcony glass ──
a = np.zeros((H * S, W * S, 3), np.float32) + np.linspace(1, .3, H * S)[:, None, None] * np.array([.05, .065, .11]); 
for (n, ar, sz, gl) in [(240, (0, 250, W, 400), (5, 15), .7), (70, (0, 200, W, 470), (14, 30), .6), (14, (0, 230, W, 520), (30, 48), .35)]: a += bokeh(n, ar, sz, CITY, gl)
a += np.asarray(img(np.flipud(a) * .3).filter(ImageFilter.GaussianBlur(26)), np.float32) / 255; base = img(a); flip = base.transpose(Image.ROTATE_180).resize((W * S // 6, H * S // 6), Image.LANCZOS); fa = arr(flip) * 1.5
def drop(x, y, r, e=1.15):
    R = int(r * e) + 2; X0, Y0 = int(x), int(y)
    if X0 - R < 0 or Y0 - R < 0 or X0 + R >= W * S or Y0 + R >= H * S: return
    yy, xx = np.mgrid[-R:R, -R:R]; d = np.hypot(xx / r, yy / (r * e)); k = np.clip((1 - d) * r / 2, 0, 1)[..., None]; u = np.clip(((xx / R * .5 + .5) * .5 + X0 / (W * S) * .5) * fa.shape[1], 0, fa.shape[1] - 1).astype(int); v = np.clip((yy / R * .5 + .5) * fa.shape[0], 0, fa.shape[0] - 1).astype(int)
    c = fa[v, u] * (1.15 - .85 * np.clip(d, 0, 1) ** 4)[..., None] + (np.exp(-((xx + r * .35) ** 2 + (yy + r * .4) ** 2) / (r * .16) ** 2) * .6)[..., None]; s = a[Y0 - R:Y0 + R, X0 - R:X0 + R]; a[Y0 - R:Y0 + R, X0 - R:X0 + R] = s * (1 - k) + c * k
for _ in range(900): drop(random.uniform(0, W * S), random.uniform(0, H * S), random.uniform(2, 6))
for _ in range(150): drop(random.uniform(0, W * S), random.uniform(0, H * S), random.uniform(7, 17))
for _ in range(16):
    x0, y0 = random.uniform(40, W * S - 40), random.uniform(40, H * S * .5); L = random.uniform(120, 460); [drop(x0 + math.sin(q / 34) * 5, y0 + q, random.uniform(3, 6)) for q in range(0, int(L), 11)]; drop(x0 + math.sin(L / 34) * 5, y0 + L, random.uniform(12, 18), 1.35)
save(grade(a, lift=.03, grain=.06, vig=.5, soft=.9, halo=.3), 'rain')

# ── the only picture of her: a mirror and a flash that hides her face ──
a = arr(Image.fromarray((raw('mirror') * 255).astype(np.uint8)).resize((W * S, H * S), Image.LANCZOS)) * .75
me = [[(-.11, -.86), (-.07, -.985), (.0, -1.02), (.07, -.985), (.115, -.86), (.13, -.7), (.15, -.56), (.1, -.52), (.2, -.49), (.31, -.42), (.35, -.2), (.37, .1), (-.37, .1), (-.35, -.2), (-.31, -.42), (-.2, -.49), (-.1, -.52), (-.15, -.56), (-.13, -.7)], [(.3, -.4), (.35, -.3), (.27, -.46), (.13, -.67), (.1, -.72), (.16, -.76), (.25, -.62), (.38, -.42)], [(-.3, -.4), (-.35, -.3), (-.27, -.46), (-.13, -.67), (-.1, -.72), (-.16, -.76), (-.25, -.62), (-.38, -.42)]]
m = shape([spline(P(q, 450, 600, 440)) for q in me]); a = comp(a, m, (.06, .1, .075), 2.2, (.24, .28, .2), (6, 6)); cam_ = Image.new('L', (W * S, H * S), 0); ImageDraw.Draw(cam_).rounded_rectangle([392 * S, 268 * S, 508 * S, 330 * S], 8 * S, fill=255); a = comp(a, cam_, (.05, .05, .055), 1.4, (.3, .3, .3), (0, 7))
fx, fy = 462 * S, 246 * S; d = np.hypot(X - fx, Y - fy); a += (np.exp(-(d / (46 * S)) ** 2) * 2.6 + np.exp(-d / (70 * S)) * .95 + np.exp(-d / (260 * S)) * .3)[..., None] * np.array([1, .97, .88]); a += (np.exp(-np.abs(Y - fy) / (2.4 * S)) * np.exp(-np.abs(X - fx) / (190 * S)) * .7)[..., None] * np.array([.8, .9, 1])
save(grade(a, lift=.05, grain=.09, vig=.4, soft=1.4, halo=.35, sat=.8), 'self')
