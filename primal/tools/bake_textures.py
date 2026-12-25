"""PRIMAL texture bake. Turns photographed and scanned sources into the small tiling maps in primal/assets/tex.
Not needed to run the game; kept so the maps can be rebuilt. See assets/CREDITS.md for where the sources come from.
  python3 bake_textures.py <folder with unpacked npm packages> <out folder>"""
import sys, os, math, random
import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage as ndi
SRC, OUT = sys.argv[1], sys.argv[2]; os.makedirs(OUT, exist_ok=True)
EN, EZ = SRC + "/aframe-enviropacks/package/asset/", SRC + "/ez/package/src/"
R = random.Random(11)
def load(p, s=1024): return np.asarray(Image.open(p).convert("RGB").resize((s, s), Image.LANCZOS), np.float32) / 255
def rgba(p): return Image.open(p).convert("RGBA")
lum = lambda a: a[..., 0] * .3 + a[..., 1] * .55 + a[..., 2] * .15
def save(a, name, q=84, n=1024): Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)).resize((n, n), Image.LANCZOS).save(f"{OUT}/{name}", quality=q, method=6)
def tile_blur(a, s): return ndi.gaussian_filter(a, s, mode="wrap") if a.ndim == 2 else np.stack([ndi.gaussian_filter(a[..., i], s, mode="wrap") for i in range(3)], -1)
def flat(a, k=.7, s=90):  # take out large blotches so tiling does not show
    m = a.mean((0, 1)); return np.clip(a * (1 - k + k * m / np.maximum(tile_blur(a, s), .02)), 0, 1)
def tone(a, rgb, sat=1., k=1.):  # shift the average colour, keep the detail
    l = lum(a)[..., None]; a = l + (a - l) * sat; return np.clip(a * (np.array(rgb, np.float32) / np.maximum(a.mean((0, 1)), .01) * k + (1 - k)), 0, 1)

# ---- single leaves, cut out of the photographs and turned to point along +x
def leaves(path, lo, hi, er):
    im = np.asarray(rgba(path), np.float32) / 255; al = im[..., 3] > .5; core = ndi.binary_erosion(al, iterations=er); lab, n = ndi.label(core); out = []
    for i in range(1, n + 1):
        m = lab == i; ar = m.sum()
        if ar < lo or ar > hi: continue
        m = ndi.binary_dilation(m, iterations=er) & al; ys, xs = np.nonzero(m); c = np.array([xs.mean(), ys.mean()]); d = np.stack([xs, ys], 1) - c; w, v = np.linalg.eigh(np.cov(d.T))
        if w[1] / max(w[0], 1) < 2.2 or m.sum() / (math.pi * 4 * math.sqrt(w[0] * w[1])) < .86: continue
        ax = v[:, 1]; t = d @ ax
        sk = (t ** 3).mean()  # the pointed end trails further out
        if sk < 0: ax = -ax
        p = Image.fromarray((np.dstack([im[..., :3], m.astype(np.float32)]) * 255).astype(np.uint8)); p = p.rotate(math.degrees(math.atan2(ax[1], ax[0])), Image.BICUBIC, center=tuple(c)); b = p.getchannel("A").point(lambda x: 255 if x > 100 else 0).getbbox(); p = p.crop(b)
        if p.width > 1.3 * p.height: out.append(p)
    return out
ASH = leaves(EZ + "lib/assets/leaves/ash_color.png", 500, 4200, 4); ASP = leaves(EZ + "lib/assets/leaves/aspen_color.png", 1200, 7000, 5); print("leaves", len(ASH), len(ASP))
def tint(p, rgb, k=.85, br=1.):
    a = np.asarray(p, np.float32) / 255; l = lum(a[..., :3]); on = a[..., 3] > .5; l = l / max(l[on].mean(), .01); l = 1 + (l - 1) * 1.15; c = np.array(rgb, np.float32) * l[..., None]; q = a.copy(); q[..., :3] = np.clip((a[..., :3] * (1 - k) + c * k) * br, 0, 1); return Image.fromarray((q * 255).astype(np.uint8))
def put(img, p, x, y, ang, L, W=None, wrap=False, shade=None):
    """Lay leaf p with its stem at x,y pointing along ang (radians, y down)."""
    W = W or L * p.height / p.width; q = p.resize((max(2, int(L)), max(2, int(W))), Image.LANCZOS); S = img.width; pad = Image.new("RGBA", (2 * q.width + 4, 2 * q.width + 4)); pad.paste(q, (pad.width // 2, pad.height // 2 - q.height // 2)); q = pad.rotate(-math.degrees(ang), Image.BICUBIC)
    for ox in ((-S, 0, S) if wrap else (0,)):
        for oy in ((-S, 0, S) if wrap else (0,)):
            px, py = int(x + ox - q.width / 2), int(y + oy - q.height / 2)
            if px > S or py > S or px + q.width < 0 or py + q.height < 0: continue
            if shade:
                sh = Image.new("RGBA", q.size, (0, 0, 0, 0)); sh.putalpha(q.getchannel("A").filter(ImageFilter.GaussianBlur(shade[1])).point(lambda v: int(v * shade[0]))); lay(img, sh, px + shade[2], py + shade[2])
            lay(img, q, px, py)
def lay(img, q, x, y):
    x0, y0, x1, y1 = max(0, x), max(0, y), min(img.width, x + q.width), min(img.height, y + q.height)
    if x1 > x0 and y1 > y0: img.alpha_composite(q.crop((x0 - x, y0 - y, x1 - x, y1 - y)), (x0, y0))

def ground():
    G = {}; N = 1024
    dirt = flat(load(EZ + "app/public/dirt_color.jpg")); need = flat(load(EN + "forrest_ground_03_2k_jpg/forrest_ground_03_diff_2k.jpg")); base = tone(need, (.23, .17, .115), .9) * .55 + tone(dirt, (.17, .125, .088), 1.) * .45
    S = 2048; im = Image.fromarray((np.dstack([base, np.ones((N, N), np.float32)]) * 255).astype(np.uint8)).resize((S, S), Image.LANCZOS)
    cols = [(.27, .175, .095), (.33, .22, .115), (.21, .135, .08), (.38, .27, .13), (.17, .12, .08), (.30, .235, .125), (.24, .20, .11), (.42, .31, .16), (.20, .21, .09), (.26, .13, .07)]
    for i in range(1500): p = R.choice(ASP if R.random() < .5 else ASH); put(im, tint(p, R.choice(cols), .93, R.uniform(.62, 1.02) * (.6 + .4 * i / 1500)), R.random() * S, R.random() * S, R.random() * 6.28, R.uniform(60, 150), None, True, (.55, 5, 5))
    G["litter"] = np.asarray(im.convert("RGB").resize((N, N), Image.LANCZOS), np.float32) / 255
    # turf: the photographed lawn, broken up with moss and soil
    grass = flat(load(EZ + "app/public/grass.jpg")); g2 = np.roll(np.rot90(grass), 311, 0); mix = tile_blur(np.random.default_rng(3).random((N, N)).astype(np.float32), 26); mix = np.clip((mix - mix.mean()) / mix.std() * .5 + .5, 0, 1)[..., None]
    G["turf"] = tone(grass, (.185, .20, .085), .9) * mix + tone(g2, (.235, .22, .105), .9) * (1 - mix)
    mud = tone(dirt, (.165, .122, .085), .85); smear = tile_blur(lum(need), 3); G["mud"] = np.clip(mud * .55 + tone(need, (.16, .12, .085), .7) * .45, 0, 1) * (.75 + .5 * (smear / smear.mean()))[..., None]
    sst = flat(load(EN + "sandstone_cracks_2k_jpg/sandstone_cracks_diff_2k.jpg")); G["sand"] = tone(sst, (.56, .47, .34), .55) * .5 + tone(need, (.56, .475, .35), .4) * .5
    G["rock"] = tone(flat(load(EN + "rock_05_2k_jpg/rock_05_diff_2k.jpg"), .6), (.29, .262, .232), .62); G["moss"] = tone(flat(load(EN + "mossy_rock_2k_jpg/mossy_rock_diff_2k.jpg"), .5), (.215, .225, .15), .75)
    disp = {"rock": EN + "rock_05_2k_jpg/rock_05_disp_2k.jpg", "moss": EN + "mossy_rock_2k_jpg/mossy_rock_disp_2k.jpg"}
    for k, a in G.items():
        h = lum(a); h = h - tile_blur(h, 40)
        if k in disp: d = lum(load(disp[k])); h = h / h.std() * .5 + (d - tile_blur(d, 60)) / max((d - tile_blur(d, 60)).std(), 1e-4)
        h = h / h.std(); st = {"litter": .75, "turf": .6, "mud": .5, "sand": .32, "rock": .8, "moss": .8}[k]; dx = np.roll(h, -1, 1) - np.roll(h, 1, 1); dy = np.roll(h, -1, 0) - np.roll(h, 1, 0)
        save(a, f"g_{k}.webp", 82); save(np.dstack([.5 - dx * st * .28, .5 - dy * st * .28, np.clip(h * .17 + .5, 0, 1)]), f"n_{k}.webp", 80, 512)

def wood():
    b = flat(load(EN + "bark_brown_02_2k_jpg/bark_brown_02_diff_2k.jpg"), .45); save(tone(b, (.27, .235, .185), .8), "f_bark.webp", 84)
    w = flat(load(EZ + "lib/assets/bark/willow_color_1k.jpg"), .6); save(tone(w, (.33, .265, .20), .9), "f_fibre.webp", 84)

GREEN = [(.155, .205, .062), (.185, .225, .075), (.125, .175, .058), (.21, .24, .085), (.145, .19, .075), (.225, .23, .08)]
def fin(im, name, N=1024):
    """Shrink, then spread leaf colour under the clear parts so edges do not fringe."""
    a = np.asarray(im.resize((N, N), Image.LANCZOS), np.float32) / 255; al = a[..., 3]; c = a[..., :3]; w = (al > .6).astype(np.float32); acc, ww = np.zeros_like(c), np.zeros_like(al)
    for s in (2, 6, 20, 80): g = ndi.gaussian_filter(w, s); acc = np.where((ww < .001)[..., None], np.stack([ndi.gaussian_filter(c[..., i] * w, s) for i in range(3)], -1) / np.maximum(g, 1e-6)[..., None] * (g > .004)[..., None], acc); ww = np.maximum(ww, (g > .004) * 1.)
    acc = np.where((ww < .5)[..., None], (c * w[..., None]).sum((0, 1)) / max(w.sum(), 1), acc); c = np.where((al > .6)[..., None], c, acc); pack(c, al, name)
def pack(c, al, name):
    """Colour on top, shape below: canvases throw away colour under clear pixels, so the two travel apart."""
    a = np.concatenate([np.clip(c, 0, 1), np.repeat(al[..., None], 3, 2)], 0); Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)).save(f"{OUT}/{name}", quality=84, method=6)
def hide():
    """Tanned skin with the short hair left on."""
    N = 1024; rg = np.random.default_rng(4); a = np.zeros((N, N), np.float32); rr = random.Random(4); big = tile_blur(rg.random((N, N)).astype(np.float32), 60); big = (big - big.mean()) / big.std(); fl = tile_blur(rg.random((N, N)).astype(np.float32), 90); fl = (fl - fl.mean()) / fl.std(); a += .5
    from PIL import ImageDraw
    im = Image.new("L", (N, N), 118); d = ImageDraw.Draw(im)
    for i in range(52000):
        x, y = rr.random() * N, rr.random() * N; an = 1.57 + fl[int(y), int(x)] * .5 + rr.gauss(0, .16); l = rr.uniform(9, 26); v = int(118 + rr.gauss(0, 34)); e = (x + math.cos(an) * l, y + math.sin(an) * l)
        for ox in (-N, 0, N):
            for oy in (-N, 0, N):
                if -30 < x + ox < N + 30 and -30 < y + oy < N + 30: d.line([(x + ox, y + oy), (e[0] + ox, e[1] + oy)], fill=max(20, min(235, v)), width=1)
    h = np.asarray(im, np.float32) / 255; h = h * .8 + tile_blur(h, 1.2) * .2; c = np.array((.36, .27, .19)) * (h / h.mean())[..., None] * (1 + big[..., None] * .16); save(c, "f_hide.webp", 80)

def line(im, pts, w0, w1, col):
    from PIL import ImageDraw
    d = ImageDraw.Draw(im); n = len(pts)
    for i in range(n - 1): w = w0 + (w1 - w0) * i / n; d.line([pts[i], pts[i + 1]], fill=tuple(int(c * 255) for c in col) + (255,), width=max(1, int(w))); d.ellipse([pts[i][0] - w / 2, pts[i][1] - w / 2, pts[i][0] + w / 2, pts[i][1] + w / 2], fill=tuple(int(c * 255) for c in col) + (255,))
S = 2048; new = lambda: Image.new("RGBA", (S, S), (0, 0, 0, 0)); pick = lambda d=1.: tuple(c * d for c in R.choice(GREEN))
def boughs():
    # leafy boughs: twigs from the middle, compound leaves along them, three depths
    def bough(bank, n, l0, l1, fat):
        im = new()
        for ps, dk in ((0, .38), (1, .66), (2, 1.)):
            for i in range(n):
                a = i / n * 6.283 + R.uniform(-.2, .2) + ps; Rr = S * R.uniform(.24, .44) * (1.06 - ps * .1); x0, y0 = S / 2, S / 2; bend = R.uniform(-.5, .5); pts = [(x0 + math.cos(a + bend * t * t) * Rr * t, y0 + math.sin(a + bend * t * t) * Rr * t) for t in np.linspace(0, 1, 14)]; line(im, pts, 9, 3, (.10 * dk, .085 * dk, .05 * dk)); m = int(R.uniform(8, 12) / fat)
                for j in range(m, -1, -1):
                    t = .04 + .96 * j / m; k = min(12, int(t * 13)); px, py = pts[k]; da = math.atan2(pts[min(13, k + 1)][1] - pts[k - 1][1], pts[min(13, k + 1)][0] - pts[k - 1][0])
                    for sd in ((-1, 1) if j < m else (0,)): put(im, tint(R.choice(bank), pick(dk), .97 if fat > 1 else .84, R.uniform(.82, 1.16)), px, py, da + sd * R.uniform(.75, 1.15), R.uniform(l0, l1), None, False, (.42, 7, 6))
        return im
    fin(bough(ASH, 11, 150, 235, 1.), "f_spray.webp"); fin(bough(ASP, 8, 250, 360, 1.7), "f_glossy.webp")
def frond():
    # palm frond: narrow leaflets off a rib, stem at the bottom
    im = new()
    for ps, dk in ((0, .62), (1, 1.)):
        for i in range(62):
            t = i / 62; y = S * .975 - t * S * .955; l = S * .485 * math.sin(math.pi * (.13 + t * .85)) ** .6
            for s in (-1, 1): a = -.5 - t * .55 + R.uniform(-.07, .07) + ps * .07; put(im, tint(R.choice(ASH), pick(dk), .84, R.uniform(.8, 1.15)), S / 2, y + ps * 9, a if s > 0 else math.pi - a, l * R.uniform(.86, 1.02), 31, False, (.4, 5, 5))
    line(im, [(S / 2, S), (S / 2, S * .5), (S / 2, 40)], 26, 8, (.27, .25, .11)); fin(im, "f_frond.webp")
def fern():
    im = new()  # fern: twice-divided
    for i in range(30):
        t = i / 30; y = S * .965 - t * S * .945; l = S * .47 * math.sin(math.pi * (.2 + t * .79))
        for s in (-1, 1):
            a = -.32 - t * .32 + R.uniform(-.05, .05); a = a if s > 0 else math.pi - a; m = max(5, int(l / 34)); dk = R.uniform(.78, 1.1); line(im, [(S / 2, y), (S / 2 + math.cos(a) * l, y + math.sin(a) * l)], 7, 3, (.13, .13, .05))
            for j in range(m):
                q = j / m; ll = 92 * (1 - q * .74) * (.62 + .4 * (1 - t)); x2, y2 = S / 2 + math.cos(a) * l * q, y + math.sin(a) * l * q
                for k in (-1, 1): put(im, tint(R.choice(ASH), pick(dk), .86, R.uniform(.85, 1.12)), x2, y2, a + k * 1.08, ll * 1.12, ll * .5, False, (.3, 3, 3))
    line(im, [(S / 2, S), (S / 2, 30)], 20, 6, (.2, .16, .08)); fin(im, "f_fern.webp")
def fans():
    im = new()  # fan palm
    for i in range(27): a = -math.pi / 2 + (i - 13) / 13 * 1.75; put(im, tint(R.choice(ASH), pick(R.uniform(.8, 1.05)), .86), S / 2, S * .94, a, S * (.84 - abs(i - 13) * .02), 92, False, (.45, 6, 6))
    fin(im, "f_fan.webp")
    p = rgba(EZ + "lib/assets/leaves/pine_color.png"); a = np.asarray(p, np.float32) / 255; b = p.getbbox(); q = tint(p, (.135, .17, .075), .72, .95).crop(b).resize((int(S * .92), S), Image.LANCZOS); im = new(); im.alpha_composite(tint(q, (.07, .09, .04), .8).resize((int(S * .8), int(S * .94))).transpose(Image.FLIP_LEFT_RIGHT), (int(S * .1), int(S * .06))); im.alpha_composite(q, (int(S * .04), 0)); fin(im, "f_needle.webp")
def grasses():
    def blades(n, wd, hs, cols, seed):  # grass and reeds: tapered, ribbed, darker at the root
        rr = random.Random(seed); im = np.zeros((S, S, 4), np.float32); yy = np.arange(S)
        for i in range(n):
            x0 = S / 2 + rr.gauss(0, 1) * S * .23; x0 = min(max(x0, S * .05), S * .95); h = S * rr.uniform(*hs); bend = (x0 - S / 2) * rr.uniform(.2, .8) + rr.uniform(-170, 170); w = rr.uniform(*wd); c = np.array(rr.choice(cols)) * rr.uniform(.75, 1.2) * (.68 + .32 * i / n); dry = rr.random() < .22
            for y in range(int(S - h), S):
                t = (S - y) / h; xc = x0 + bend * t * t; ww = w * (1 - t ** 2.6) * (.75 + .25 * min(1, t * 5)) + .8; a, b = int(max(0, xc - ww)), int(min(S, xc + ww + 1))
                if b <= a: continue
                u = (np.arange(a, b) - xc) / ww; sh = (.78 + .3 * u * (1 if i % 2 else -1)) * (.92 + .1 * np.cos(u * 14)) * (.62 + .45 * t ** .7); cc = c * (1 - (t * .5 if dry else 0)) + np.array((.42, .35, .18)) * (t * .5 if dry else 0); im[y, a:b, :3] = cc * sh[:, None]; im[y, a:b, 3] = 1
        return Image.fromarray((np.clip(im, 0, 1) * 255).astype(np.uint8))
    fin(blades(330, (3, 8.5), (.3, .97), [(.225, .24, .115), (.25, .25, .125), (.20, .22, .10), (.30, .275, .155), (.27, .265, .14)], 5), "f_grass.webp"); fin(blades(46, (10, 20), (.6, .97), [(.21, .225, .10), (.27, .26, .13)], 9), "f_reed.webp")
def banana():
    im = np.zeros((S, S, 4), np.float32); Y, X = np.mgrid[0:S, 0:S]; t = (S - Y) / (S * .985); x = (X - S / 2) / S; w = .205 * np.clip(np.sin(np.pi * np.clip(t, 0, 1) ** .8), 0, 1) ** .62; u = x / np.maximum(w, 1e-4); nz = tile_blur(np.random.default_rng(5).random((S, S)).astype(np.float32), 14); nz = (nz - nz.mean()) / nz.std(); vein = np.cos((t * 1.02 - np.abs(x) * .55) * 260); fine = np.cos((t * 1.02 - np.abs(x) * .55) * 900)  # one great leaf, torn by wind along its veins
    tear = np.zeros((S, S), bool); rr = random.Random(8)
    for i in range(16): t0 = rr.uniform(.15, .92); sd = rr.choice((-1, 1)); dp = rr.uniform(.2, .75); tear |= (np.abs(t * 1.02 - np.abs(x) * .55 - t0) < (np.abs(u) - dp) * rr.uniform(.006, .022)) & (np.sign(x) == sd)
    rib = np.exp(-(x / .008) ** 2); sh = (.86 + .09 * vein + .035 * fine + .10 * nz) * np.where(x > 0, 1.1, .84) * (1 - .22 * np.abs(u) ** 4); c = np.array((.165, .215, .07)) * sh[..., None]; edge = np.clip((np.abs(u) - .9) * 8 + nz * .3, 0, 1)[..., None]; c = c * (1 - edge * .7) + np.array((.27, .19, .09)) * edge * .7; c = c * (1 - rib[..., None]) + np.array((.33, .34, .15)) * rib[..., None]; im[..., :3] = c; im[..., 3] = ((np.abs(u) < 1) & (t < 1) & (t > 0) & ~tear) | ((np.abs(x) < .009) & (t < .5)); fin(Image.fromarray((np.clip(im, 0, 1) * 255).astype(np.uint8)), "f_banana.webp")
def creepers():
    im = new()  # hanging creeper
    for i in range(12):
        x = S * (.08 + .84 * R.random()); L = S * R.uniform(.5, 1); pts = [(x, 0)]
        while pts[-1][1] < L: x += R.uniform(-9, 9); pts.append((x, pts[-1][1] + 40))
        line(im, pts, R.uniform(8, 18), 4, (.14, .11, .07))
        for q in pts:
            for sd in (0, 1):
                if R.random() < .8: put(im, tint(R.choice(ASH), pick(R.uniform(.55, 1.05)), .85), q[0], q[1], R.uniform(.3, 1.2) if sd else math.pi - R.uniform(.3, 1.2), R.uniform(75, 140), None, False, (.35, 4, 4))
    fin(im, "f_vine.webp"); im = new()  # flowers over low leaves
    for i in range(70): a = R.random() * 6.28; r = math.sqrt(R.random()) * S * .32; put(im, tint(R.choice(ASH), pick(.45 + .55 * i / 70), .84), S / 2 + math.cos(a) * r, S * .6 + math.sin(a) * r, a, R.uniform(150, 230), None, False, (.4, 6, 6))
    for i in range(15):
        x, y, c, L = S * R.uniform(.18, .82), S * R.uniform(.1, .66), R.choice([(.74, .70, .60), (.62, .30, .34), (.68, .52, .20), (.55, .40, .62)]), R.uniform(48, 82); line(im, [(x, y), (S / 2 + (x - S / 2) * .5, S * .8)], 7, 7, (.14, .17, .06))
        for p in range(6): put(im, tint(R.choice(ASP), c, .93, R.uniform(.85, 1.1)), x, y, p / 6 * 6.283 + R.uniform(-.1, .1), L, L * .52, False, (.3, 3, 2))
        put(im, tint(R.choice(ASP), (.55, .42, .12), .95), x - 12, y, 0, 24, 24)
    fin(im, "f_flower.webp")
def people():
    """Skin (torso and pelvis painted plain: those parts are always dressed and never drawn), hair, brows, lashes."""
    import json
    from PIL import ImageDraw
    A = SRC + "/ara3d-data/package/assets/web/textures/"; M = json.load(open(os.environ["MASK"])); N = 1024
    for k, src in (("ym", "young_caucasian_male"), ("yf", "young_caucasian_female"), ("om", "old_caucasian_male"), ("of", "old_caucasian_female")):
        im = Image.open(A + f"skin_{src}.jpg").convert("RGB").resize((N, N), Image.LANCZOS); m = Image.new("L", (N, N), 0); d = ImageDraw.Draw(m)
        for q in M["pelvis"] + (M["breast"] if k[1] == "f" else []): d.polygon([(u * N, (1 - v) * N) for u, v in q], fill=255)
        m = m.filter(ImageFilter.MaxFilter(9)); a = np.asarray(im, np.float32) / 255; w = np.asarray(m, np.float32) / 255; keep = 1 - w; near = ndi.distance_transform_edt(w > 0, return_distances=False, return_indices=True); fill = a[near[0], near[1]]; fill = np.stack([ndi.gaussian_filter(fill[..., i], 14) for i in range(3)], -1)
        w = np.clip(ndi.gaussian_filter(w, 10) * 1.6, 0, 1)[..., None]; save(a * (1 - w) + fill * w, f"p_skin_{k}.webp", 84)
    E = SRC + "/ara3d-data/package/assets/"; L = ["hair_short02", "hair_short04", "hair_bob02", "hair_long01", "hair_ponytail01", "hair_braid01", "hair_afro01", "eyebrows_eyebrow001", "eyebrows_eyebrow003", "eyebrows_eyebrow008", "eyelashes_eyelashes01"]; n = 512; rows = []
    for k in L:
        f = next(f for f in (E + "textures/" + k + ".png", A + k + ".png") if os.path.exists(f)); a = np.asarray(Image.open(f).convert("RGBA").resize((n, n), Image.LANCZOS), np.float32) / 255; al = a[..., 3]; l = lum(a); on = al > .5; m = l[on].mean() if on.any() else .5; l = np.where(on, l, m); l = ndi.gaussian_filter(l, .4); l = np.clip(.5 + (l - m) / max(l[on].std(), .02) * .17, 0, 1); rows.append(np.dstack([l, al, np.zeros_like(l)]))
    a = np.concatenate(rows, 0); Image.fromarray((a * 255).astype(np.uint8)).save(f"{OUT}/p_hair.webp", quality=88, method=6)
if __name__ == "__main__":
    w = sys.argv[3:] or ["ground", "wood", "hide", "boughs", "frond", "fern", "fans", "grasses", "banana", "creepers"]
    for k in w: globals()[k]()
