"""Procedural textures for the room. All original, nothing downloaded."""
import cv2, numpy as np
from pathlib import Path
OUT = Path(__file__).parent / 'out' / 'tex'; OUT.mkdir(parents=True, exist_ok=True)
rng = np.random.default_rng(7)

def noise(h, w, gy, gx, oct=4):
    out = np.zeros((h, w), np.float32); amp = 1.0
    for o in range(oct):
        g = rng.random((max(2, int(gy * 2**o)), max(2, int(gx * 2**o)))).astype(np.float32)
        out += amp * cv2.resize(g, (w, h), interpolation=cv2.INTER_CUBIC); amp *= 0.5
    out -= out.min(); return out / out.max()

def mix(a, b, t): return a[None, None] * (1 - t[..., None]) + b[None, None] * t[..., None]
C = lambda h: np.array([int(h[i:i+2], 16) / 255 for i in (0, 2, 4)], np.float32)
def save(name, img): cv2.imwrite(str(OUT / name), (np.clip(img, 0, 1)[..., ::-1] * 255).astype(np.uint8))

def wood(h, w, dark, mid, light, rings=9.0, warp=1.6):
    """Grain runs along x."""
    yy = np.linspace(0, 1, h, dtype=np.float32)[:, None]
    w1 = noise(h, w, 3, 2, 4) * warp
    r = np.sin((yy * rings + w1 * 2.2) * 2 * np.pi) * .5 + .5
    r = r ** 1.6
    fibre = noise(h, w, h / 5, 7, 2); pores = noise(h, w, h / 3, 34, 1)
    broad = noise(h, w, 4, 2, 2)
    t = np.clip(.18 + .42 * r * .7 + .17 * fibre + .22 * broad - .12, 0, 1)
    img = mix(C(mid), C(light), t)
    img = img * (1 - .30 * (1 - broad)[..., None] * (C('ffffff') - C(dark)))
    img *= (1 - .16 * np.clip((pores - .66) * 4, 0, 1))[..., None]
    return img

def planks(h, w, n, *cols):
    rows = []; ph = h // n
    for i in range(n):
        p = wood(ph, w, *cols, rings=2.2, warp=1.1) * (.86 + .22 * rng.random())
        p = np.roll(p, rng.integers(w), axis=1)
        for x in rng.integers(0, w, 2): p[:, max(0, x-1):x+1] *= .45
        p[:2] *= .45; rows.append(p)
    return np.vstack(rows)

def outside(h, w, night):
    """Soft, out-of-focus garden and sky seen through the window."""
    v = np.linspace(0, 1, h, dtype=np.float32)[:, None]
    if night: img = mix(C('0c1830'), C('2b3550'), np.repeat(np.clip(v * 1.5, 0, 1), w, 1))
    else: img = mix(C('9cc4e8'), C('f3efe2'), np.repeat(np.clip(v * 1.7, 0, 1), w, 1))
    hill = .56 + .07 * np.sin(np.linspace(0, 9, w)) + .09 * (noise(1, w, 1, 12, 3)[0] - .5)
    trees = np.clip((np.linspace(0, 1, h)[:, None] - hill[None]) * 22, 0, 1).astype(np.float32)
    g = noise(h, w, 16, 26, 4)
    leaf = mix(C('0b1512'), C('16241d'), g) if night else mix(C('3f6136'), C('b4c98b'), g)
    img = img * (1 - trees[..., None]) + leaf * trees[..., None]
    if night:
        dots = np.zeros_like(img)
        for _ in range(150):
            c = [C('ffc27a'), C('ffe1b0'), C('ff8f5a'), C('bfd6ff')][rng.integers(4)]
            cv2.circle(dots, (int(rng.integers(w)), int(h * (.50 + .20 * rng.random()))), int(rng.integers(5, 15)), [float(x) for x in c * rng.uniform(.4, 1.2)], -1, cv2.LINE_AA)
        img = np.maximum(img, cv2.GaussianBlur(dots, (0, 0), 1.6)); return img
    return cv2.GaussianBlur(img, (0, 0), 14)

def blobs(h, w, bg, items, blur=0):
    img = np.ones((h, w, 3), np.float32) * C(bg)
    for col, pts in items: cv2.fillPoly(img, [np.int32(np.array(pts) * [w, h])], [float(x) for x in C(col)], cv2.LINE_AA)
    return cv2.GaussianBlur(img, (0, 0), blur) if blur else img

def arc(cx, cy, r, a0=0, a1=360, sy=1.0): 
    a = np.radians(np.linspace(a0, a1, 90)); return np.stack([cx + r * np.cos(a), cy + r * sy * np.sin(a)], 1)

def build():
    save('walnut.png', wood(1720, 4096, '5b4636', '7d5f47', 'bd9a73', rings=7))
    save('oak.png', wood(1024, 2048, '8a6848', 'a67c52', 'd9b98c', rings=5))
    save('floor.png', planks(2048, 2048, 12, '8a6848', '9c7850', 'cfae82'))
    save('ceiling.png', planks(1536, 2048, 9, '80552f', '9a6738', 'cf9a5f'))
    p = noise(1024, 1024, 6, 6, 6); save('plaster.png', mix(C('d9cdbb'), C('ebe2d4'), p))
    save('outside_day.png', outside(700, 1600, False)); save('outside_night.png', outside(700, 1600, True))
    save('art.png', blobs(1320, 1000, 'efe5d3', [('d9683c', arc(.60, .34, .23, sy=.758)), ('23483f', np.vstack([[0, 1], arc(.36, .86, .52, 180, 360, .55), [1, 1]])), ('e3b15d', np.vstack([[0, 1], arc(.82, 1.0, .50, 180, 360, .5), [1, 1]]))]))
    h, w = 800, 1232; yy, xx = np.mgrid[0:h, 0:w].astype(np.float32); xx /= w; yy /= h
    t = np.clip(yy * .9 + .18 * np.sin(xx * 5 + 1), 0, 1); wall = mix(C('f6d9b0'), C('e0703f'), t)
    for i, c in enumerate(['b94a2f', '6d3331', '2c2630']):
        ridge = .52 + .15 * i + .07 * np.sin(xx * (5 + 2 * i) + i * 2.1) + .03 * np.sin(xx * 17 + i)
        m = np.clip((yy - ridge) * 160, 0, 1)[..., None]; wall = wall * (1 - m) + C(c) * m
    save('wallpaper.png', wall)
    l = noise(512, 256, 10, 4, 4); leaf = mix(C('2c4a2b'), C('5c8246'), l)
    for k in range(9):
        y = int(30 + k * 54); cv2.line(leaf, (128, y + 24), (0, y - 26), [.42, .56, .34], 2, cv2.LINE_AA); cv2.line(leaf, (128, y + 24), (255, y - 26), [.42, .56, .34], 2, cv2.LINE_AA)
    cv2.line(leaf, (128, 0), (128, 511), [.55, .66, .42], 5, cv2.LINE_AA); save('leaf.png', leaf)

if __name__ == '__main__': build()
