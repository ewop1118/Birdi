"""Quick clay render of a baked mesh, for judging the sculpt. usage: clay.py out.png WxH file.json view[:zoomregion] ..."""
import sys, json, struct
import numpy as np
from PIL import Image
def load(p):
    b = open(p, 'rb').read(); n, t = struct.unpack('<II', b[:8]); o = 8
    f = lambda c, k: np.frombuffer(b, '<f4', n * k, c).reshape(n, k)
    P = f(o, 3); o += n * 12; N = f(o, 3); o += n * 12; C = f(o, 4); o += n * 16
    return P, N, C, np.frombuffer(b, '<u4', t * 3, o).reshape(t, 3)
def render(m, W, H, yaw, pitch, box=None):
    P, N, C, I = m; cy, sy, cp, sp = np.cos(yaw), np.sin(yaw), np.cos(pitch), np.sin(pitch)
    R = np.array([[cy, 0, -sy], [-sy * sp, cp, -cy * sp], [sy * cp, sp, cy * cp]]); Q = P @ R.T; M = N @ R.T
    B = P if box is None else P[np.all((P >= box[0]) & (P <= box[1]), 1)]; B = B @ R.T; lo, hi = B.min(0), B.max(0); s = min(W / (hi[0] - lo[0]), H / (hi[1] - lo[1])) * 0.94; c = (lo + hi) / 2
    X = (Q[:, 0] - c[0]) * s + W / 2; Y = H / 2 - (Q[:, 1] - c[1]) * s; Z = Q[:, 2]
    k = 4; T = I; a, b, d = T[:, 0], T[:, 1], T[:, 2]; zb = np.full(W * H, -1e9); img = np.zeros((W * H, 3), np.float32); img[:] = (0.62, 0.6, 0.56)
    L1 = np.array([-0.45, 0.75, 0.5]); L1 /= np.linalg.norm(L1); kind = C[:, 3]
    base = np.where(kind[:, None] == 0, np.array([[0.62, 0.55, 0.46]]), C[:, :3] * 0.9 + 0.05); ao = np.where(kind == 0, C[:, 0], 1); cv = np.where(kind == 0, C[:, 1], 0.5)
    n = M / (np.linalg.norm(M, axis=1, keepdims=True) + 1e-9); li = np.clip(n @ L1, 0, 1) * 1.05 + (0.32 + 0.2 * n[:, 1]) * ao; hv = L1 + np.array([0, 0, 1]); hv /= np.linalg.norm(hv); sp_ = np.clip(n @ hv, 0, 1) ** 24 * 0.18
    col = base * (li * (0.55 + 0.9 * cv) * (0.4 + 0.6 * ao))[:, None] + sp_[:, None]
    e = np.maximum(np.maximum(np.hypot(X[a] - X[b], Y[a] - Y[b]), np.hypot(X[b] - X[d], Y[b] - Y[d])), np.hypot(X[a] - X[d], Y[a] - Y[d])); mxs = np.array([X[a], X[b], X[d]]); vis = (mxs.max(0) > 0) & (mxs.min(0) < W); mys = np.array([Y[a], Y[b], Y[d]]); vis &= (mys.max(0) > 0) & (mys.min(0) < H)
    for lim0, lim in [(0, 1), (1, 2), (2, 4), (4, 8), (8, 16), (16, 32), (32, 64), (64, 256)]:
        q = np.where(vis & (e >= lim0) & (e < lim))[0]
        if not len(q): continue
        g = int(lim * 1.6) + 2
        for i in range(g + 1):
            for j in range(g + 1 - i):
                u, v = i / g, j / g; w = 1 - u - v; A, B_, D = a[q], b[q], d[q]
                x = (X[A] * w + X[B_] * u + X[D] * v).astype(int); y = (Y[A] * w + Y[B_] * u + Y[D] * v).astype(int); z = Z[A] * w + Z[B_] * u + Z[D] * v; ok = (x >= 0) & (x < W) & (y >= 0) & (y < H); idx = y[ok] * W + x[ok]; z = z[ok]; cc = (col[A] * w + col[B_] * u + col[D] * v)[ok]
                np.maximum.at(zb, idx, z); win = zb[idx] <= z + 1e-9; img[idx[win]] = cc[win]
    return Image.fromarray((np.clip(img, 0, 1) ** 0.8 * 255).astype('uint8').reshape(H, W, 3))
if __name__ == '__main__':
    out, wh, views = sys.argv[1], sys.argv[2], sys.argv[3:]; W, H = map(int, wh.split('x')); ims = []
    for v in views:
        f, yaw, pitch, *bx = v.split(','); m = load(f); box = None
        if bx: b = list(map(float, bx)); box = (np.array(b[:3]), np.array(b[3:]))
        ims.append(render(m, W * 2, H * 2, float(yaw), float(pitch), box).resize((W, H), Image.LANCZOS))
    c = 2 if len(ims) < 5 else 3; r = -(-len(ims) // c); S = Image.new('RGB', (W * c, H * r))
    for i, im in enumerate(ims): S.paste(im, (i % c * W, i // c * H))
    S.save(out)
