import os
"""Bake the room: python bake.py [scale] [passes] [day|night|both]. Writes out/room-*.png and ../public/room/*."""
import sys, json, subprocess, time
from pathlib import Path
import cv2, numpy as np, mitsuba as mi
mi.set_variant('scalar_rgb')
from mitsuba import ScalarTransform4f as T
import textures
HERE = Path(__file__).parent; OUT = HERE / 'out'; TEX = OUT / 'tex'; PUB = HERE.parent / 'public' / 'room'; PUB.mkdir(parents=True, exist_ok=True)
EYE = np.array([0, 0, 1.22]); PITCH = -8.0; HFOV = 110.0; W, H = 2880, 1760
rng = np.random.default_rng(11)

# ---------- geometry ----------
def box_uv(P, N, scale):
    a = np.abs(N); u = np.where(a[:, 0] > np.maximum(a[:, 1], a[:, 2]), P[:, 1], P[:, 0])
    v = np.where(a[:, 2] >= np.maximum(a[:, 0], a[:, 1]), P[:, 1], P[:, 2])
    return np.stack([u, v], 1) / scale

def finish(tris, crease=38, uv=(1, 1), uvs=None):
    """Triangle soup -> positions, normals split at hard edges, uvs."""
    tris = np.asarray(tris, np.float64); e1 = tris[:, 1] - tris[:, 0]; e2 = tris[:, 2] - tris[:, 0]
    fn = np.cross(e1, e2); area = np.linalg.norm(fn, axis=1); ok = area > 1e-14; tris, fn, area = tris[ok], fn[ok], area[ok]
    if uvs is not None: uvs = uvs[ok]
    unit = fn / area[:, None]; P = tris.reshape(-1, 3)
    _, inv = np.unique(np.round(P, 6), axis=0, return_inverse=True); inv = inv.ravel()
    fi = np.repeat(np.arange(len(tris)), 3); order = np.argsort(inv, kind='stable'); N = np.zeros_like(P); c = np.cos(np.radians(crease))
    for grp in np.split(order, np.flatnonzero(np.diff(inv[order])) + 1):
        f = fi[grp]; w = (unit[f] @ unit[f].T > c) @ fn[f] if len(grp) > 1 else fn[f]; N[grp] = w
    N /= np.maximum(np.linalg.norm(N, axis=1), 1e-12)[:, None]
    UV = uvs.reshape(-1, 2) if uvs is not None else box_uv(P, np.repeat(unit, 3, 0), np.array(uv))
    return P, N, UV

def box(x0, x1, y0, y1, z0, z1):
    c = np.array([[x, y, z] for x in (x0, x1) for y in (y0, y1) for z in (z0, z1)])
    q = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
    return np.array([[c[a], c[b], c[d]] for a, b, e, d in q] + [[c[b], c[e], c[d]] for a, b, e, d in q])

def quad(a, b, c, d): a, b, c, d = map(np.array, (a, b, c, d)); return np.array([[a, b, c], [a, c, d]], float)
QUV = np.array([[[0, 1], [1, 1], [1, 0]], [[0, 1], [1, 0], [0, 0]]], float)  # v flipped: image top = last corners

def obj_parts(path):
    V, parts, cur = [], {}, None
    for line in open(path):
        s = line.split()
        if not s: continue
        if s[0] == 'o': cur = parts.setdefault(s[1], [])
        elif s[0] == 'v': V.append([float(x) for x in s[1:4]])
        elif s[0] == 'f':
            i = [int(x.split('/')[0]) - 1 for x in s[1:]]
            cur += [(i[0], i[k], i[k + 1]) for k in range(1, len(i) - 1)]
    V = np.array(V); return {k: V[np.array(f)] for k, f in parts.items()}

def leaf(base, az, el, length, width, droop, seg=9):
    d = np.array([np.cos(az), np.sin(az)]); side = np.array([-d[1], d[0], 0]); p = np.array(base, float); pts, e = [], el; rows = []
    for i in range(seg + 1):
        t = i / seg; wd = width * np.sin(np.pi * min(1, t * .93 + .07)) ** .75 * (1 - t * .35); cup = wd * .28
        rows.append([p - side * wd / 2 + [0, 0, cup], p.copy(), p + side * wd / 2 + [0, 0, cup]])
        p = p + length / seg * np.array([d[0] * np.cos(e), d[1] * np.cos(e), np.sin(e)]); e -= droop / seg
    tr, uv = [], []
    for i in range(seg):
        for k in (0, 1):
            a, b, c, f = rows[i][k], rows[i][k + 1], rows[i + 1][k + 1], rows[i + 1][k]; u = lambda r, q: [q / 2, r / seg]
            tr += [[a, b, c], [a, c, f]]; uv += [[u(i, k), u(i, k + 1), u(i + 1, k + 1)], [u(i, k), u(i + 1, k + 1), u(i + 1, k)]]
    return np.array(tr), np.array(uv)

def stem(p0, p1, r, n=7):
    p0, p1 = np.array(p0, float), np.array(p1, float); d = p1 - p0; a = np.cross(d, [1, .2, .1]); a /= np.linalg.norm(a); b = np.cross(d / np.linalg.norm(d), a)
    ring = [a * np.cos(t) * r + b * np.sin(t) * r for t in np.linspace(0, 2 * np.pi, n + 1)]
    return np.array([x for i in range(n) for x in ([p0 + ring[i], p0 + ring[i + 1], p1 + ring[i + 1]], [p0 + ring[i], p1 + ring[i + 1], p1 + ring[i]])])

def build():
    subprocess.run([os.environ.get('SCULTA', 'sculta'), 'eval', '--strict', '--scene', '--out', str(OUT / 'props.obj'), str(HERE / 'props.sculta')], check=True, capture_output=True)
    s = obj_parts(OUT / 'props.obj'); g = {}  # name -> (tris, material, kwargs)
    mats = dict(desk='walnut', laptop_body='alu', trackpad='alu_smooth', laptop_feet='rubber', lid='alu', hinge='rubber', saucer='ceramic', cup='ceramic', coffee='coffee', notebook='book_green', strap='book_orange', pen='rubber', pen_tip='brass',
        lamp_base='black', lamp_arm='brass', lamp_head='black', lamp_cap='brass', bulb='bulb', pot_small='terracotta', soil_small='soil', pot_big='pot', soil_big='soil', credenza='oak', credenza_gaps='rubber', credenza_legs='black', shelf='oak', vase='terracotta',
        bowl='ceramic', floor_lamp_base='black', floor_lamp_pole='black', floor_lamp_shade='shade', floor_lamp_bulb='bulb_floor')
    for k in 'abcde': mats['keys_' + k] = 'keys'
    for k, t in s.items(): g[k] = (t, mats[k], dict(uv={'walnut': (2.05, .88), 'oak': (1.6, .8)}.get(mats[k], (1, 1))))
    # keyboard well floor
    g['well'] = (box(-.137, .137, .656, .756, .7500, .7512), 'rubber', {})
    # laptop screen, in the lid's plane
    a = np.radians(20); hy, hz = .7765, .7515
    def on_lid(x, up): return [x, hy + np.sin(a) * up - .00285 * np.cos(a), hz + np.cos(a) * up + .00285 * np.sin(a)]
    g['screen'] = (quad(on_lid(-.1505, .012), on_lid(.1505, .012), on_lid(.1505, .2075), on_lid(-.1505, .2075)), 'screen', dict(uvs=QUV))
    g['desk_legs'] = (np.vstack([box(x - .02, x + .02, y - .02, y + .02, 0, .706) for x in (-.93, .93) for y in (.36, 1.08)]), 'black', {})
    # room shell
    L, R, B, F, Z = -2.3, 1.75, 3.2, -1.7, 2.7; y0, y1, z0, z1 = .25, 2.95, .32, 2.42
    g['floor'] = (quad([L, F, 0], [R, F, 0], [R, B, 0], [L, B, 0]), 'floor', dict(uv=(2.2, 2.2)))
    g['ceiling'] = (quad([L, B, Z], [R, B, Z], [R, F, Z], [L, F, Z]), 'ceiling', dict(uv=(2.6, 1.9)))
    g['wall_back'] = (quad([L, B, 0], [R, B, 0], [R, B, Z], [L, B, Z]), 'plaster', dict(uv=(2, 2)))
    g['wall_left'] = (quad([L, F, 0], [L, B, 0], [L, B, Z], [L, F, Z]), 'plaster', dict(uv=(2, 2)))
    g['wall_front'] = (quad([R, F, 0], [L, F, 0], [L, F, Z], [R, F, Z]), 'plaster', dict(uv=(2, 2)))
    th = .14
    g['wall_right'] = (np.vstack([box(R, R + th, F, B, 0, z0), box(R, R + th, F, B, z1, Z), box(R, R + th, F, y0, z0, z1), box(R, R + th, y1, B, z0, z1)]), 'plaster', dict(uv=(2, 2)))
    fr = [box(R + .03, R + .08, y0, y1, z0, z0 + .045), box(R + .03, R + .08, y0, y1, z1 - .045, z1), box(R + .035, R + .075, y0, y1, 1.86, 1.895)]
    fr += [box(R + .03, R + .08, y - .02, y + .02, z0, z1) for y in np.linspace(y0 + .02, y1 - .02, 5)]
    g['frame'] = (np.vstack(fr), 'black', {}); g['sill'] = (box(R - .05, R + .03, y0 - .03, y1 + .03, z0 - .03, z0), 'oak', dict(uv=(.8, 1.6)))
    g['skirting'] = (np.vstack([box(L, R, B - .014, B, 0, .09), box(L, L + .014, F, B, 0, .09)]), 'ceramic', {})
    # timber slats on the back wall, left
    xs = np.arange(L + .02, -1.22, .044); g['slat_back'] = (box(L, -1.215, B - .012, B - .002, .09, Z), 'rubber', {})
    g['slats'] = (np.vstack([box(x, x + .027, B - .045, B - .012, .09, Z) for x in xs]), 'oak', dict(uv=(.9, 2.4)))
    # framed print
    x0, x1, pz0, pz1 = -.98, -.50, 1.36, 1.99
    g['print_frame'] = (np.vstack([box(x0 - .022, x1 + .022, B - .03, B, pz0 - .022, pz0), box(x0 - .022, x1 + .022, B - .03, B, pz1, pz1 + .022), box(x0 - .022, x0, B - .03, B, pz0, pz1), box(x1, x1 + .022, B - .03, B, pz0, pz1)]), 'oak', dict(uv=(.8, .8)))
    g['print'] = (quad([x0, B - .012, pz0], [x1, B - .012, pz0], [x1, B - .012, pz1], [x0, B - .012, pz1]), 'art', dict(uvs=QUV))
    # books
    cols = ['book_green', 'book_orange', 'book_cream', 'book_navy', 'book_sand', 'book_brick']; x = -.28; stacks = {c: [] for c in cols}; last = None
    while x < .60:
        w, h, d = rng.uniform(.018, .042), rng.uniform(.165, .235), rng.uniform(.13, .165); c = cols[rng.integers(6)]
        if c == last: continue
        last = c; stacks[c].append(box(x, x + w, 2.975, 2.975 + d, 1.596, 1.596 + h))
        band = 'book_cream' if c != 'book_cream' else 'book_navy'; stacks[band].append(box(x + .003, x + w - .003, 2.9742, 2.976, 1.596 + h * .70, 1.596 + h * .76)); x += w + .0012
    z = .70
    for w, d, h, c in [(.27, .20, .032, 'book_navy'), (.25, .185, .026, 'book_cream'), (.22, .165, .03, 'book_brick')]: stacks[c].append(box(-.42 - w / 2, -.42 + w / 2, 2.94 - d / 2, 2.94 + d / 2, z, z + h)); z += h
    for c, b in stacks.items(): g['books_' + c] = (np.vstack(b), c, {})
    # plants
    lv, lu, st = [], [], []
    for i in range(30):
        az = i * 2.4 + rng.uniform(-.2, .2); r = rng.uniform(.004, .028); b = np.array([.70 + r * np.cos(az), .93 + r * np.sin(az), .815]); up = rng.uniform(.04, .17); out = rng.uniform(.01, .05)
        tip = b + [out * np.cos(az), out * np.sin(az), up]; st.append(stem(b, tip, .0016)); t, u = leaf(tip, az, rng.uniform(.3, 1.0), rng.uniform(.07, .11), rng.uniform(.04, .058), rng.uniform(.8, 1.7)); lv.append(t); lu.append(u)
    for i in range(17):
        az = i * 2.4 + rng.uniform(-.25, .25); b = np.array([-1.72 + .05 * np.cos(az), 2.62 + .05 * np.sin(az), .33]); up = .30 + 1.02 * (i / 16) ** .8; out = rng.uniform(.08, .24)
        tip = b + [out * np.cos(az), out * np.sin(az), up]; st.append(stem(b, tip, .0075)); t, u = leaf(tip, az, rng.uniform(.7, 1.15), rng.uniform(.38, .54), rng.uniform(.17, .24), rng.uniform(1.0, 1.9), 14)
        t = t.copy(); t[..., 0] = np.clip(t[..., 0], L + .02, None); t[..., 1] = np.clip(t[..., 1], None, B - .06); lv.append(t); lu.append(u)
    g['leaves'] = (np.vstack(lv), 'leaf', dict(uvs=np.vstack(lu), crease=80)); g['stems'] = (np.vstack(st), 'stem', {})
    return g

# ---------- materials ----------
def rgb(h): return {'type': 'rgb', 'value': [((int(h[i:i+2], 16) / 255 + .055) / 1.055) ** 2.4 if int(h[i:i+2], 16) > 10 else int(h[i:i+2], 16) / 255 / 12.92 for i in (0, 2, 4)]}
def tex(n): return {'type': 'bitmap', 'filename': str(TEX / n), 'wrap_mode': 'mirror'}
def pbr(c, rough=.5, metal=0., spec=.5, **k): return {'type': 'twosided', 'bsdf': {'type': 'principled', 'base_color': c, 'roughness': rough, 'metallic': metal, 'specular': spec, **k}}
MAT = dict(walnut=lambda: pbr(tex('walnut.png'), .36, spec=.45), oak=lambda: pbr(tex('oak.png'), .5, spec=.35), floor=lambda: pbr(tex('floor.png'), .34, spec=.4), ceiling=lambda: pbr(tex('ceiling.png'), .55, spec=.3), plaster=lambda: pbr(tex('plaster.png'), .9, spec=.1),
    alu=lambda: pbr(rgb('a9a8a6'), .34, .92), alu_smooth=lambda: pbr(rgb('b4b3b1'), .26, .85), rubber=lambda: pbr(rgb('1b1b1d'), .6), keys=lambda: pbr(rgb('232326'), .48), black=lambda: pbr(rgb('242321'), .38, .2), brass=lambda: pbr(rgb('c69a55'), .28, 1.),
    ceramic=lambda: pbr(rgb('efe9de'), .16, spec=.55), coffee=lambda: pbr(rgb('2a1408'), .05, spec=.5), terracotta=lambda: pbr(rgb('b8623f'), .7, spec=.25), pot=lambda: pbr(rgb('d8cfc1'), .75, spec=.2), soil=lambda: pbr(rgb('2b1e15'), .95, spec=.05),
    shade=lambda: {'type': 'principledthin', 'base_color': rgb('f3e2c6'), 'roughness': .8, 'diff_trans': 1.1, 'eta': 1.3, 'spec_trans': 0.}, leaf=lambda: pbr(tex('leaf.png'), .42, spec=.4), stem=lambda: pbr(rgb('5f7a45'), .6), art=lambda: pbr(tex('art.png'), .8, spec=.15),
    book_green=lambda: pbr(rgb('2f5a4d'), .65), book_orange=lambda: pbr(rgb('d9683c'), .6), book_cream=lambda: pbr(rgb('e9dfcc'), .7), book_navy=lambda: pbr(rgb('27344c'), .6), book_sand=lambda: pbr(rgb('c9ab7c'), .65), book_brick=lambda: pbr(rgb('8d4130'), .65))

def scene(g, mode, scale, seed_spp, kind='beauty'):
    """kind: beauty | outside (only the view through the window) | guides (albedo, normal, depth for the denoiser)."""
    day = mode == 'day'; emit = lambda r: {'type': 'area', 'radiance': {'type': 'rgb', 'value': list(r)}}
    d = {'type': 'scene', 'integrator': {'beauty': {'type': 'path', 'max_depth': 9, 'rr_depth': 5}, 'outside': {'type': 'path', 'max_depth': 1}, 'glow': {'type': 'path', 'max_depth': 1}, 'guides': {'type': 'aov', 'aovs': 'al:albedo,nn:sh_normal,dd:depth'}}[kind]}
    look = EYE + [0, np.cos(np.radians(PITCH)), np.sin(np.radians(PITCH))]
    d['cam'] = {'type': 'perspective', 'fov': HFOV, 'fov_axis': 'x', 'near_clip': .05, 'far_clip': 50, 'to_world': T().look_at(origin=list(EYE), target=list(look), up=[0, 0, 1]),
        'film': {'type': 'hdrfilm', 'width': int(W * scale), 'height': int(H * scale), 'rfilter': {'type': 'gaussian'}, 'pixel_format': 'rgb', 'component_format': 'float32'}, 'sampler': {'type': 'independent', 'sample_count': seed_spp}}
    bitmaps = OUT / f'mesh-{mode}'; bitmaps.mkdir(exist_ok=True)
    for k, (t, m, kw) in g.items():
        P, N, UV = finish(t, **kw); f = bitmaps / f'{k}.ply'
        with open(f, 'wb') as fh:
            fh.write(f'ply\nformat binary_little_endian 1.0\nelement vertex {len(P)}\n'.encode() + b''.join(f'property float {x}\n'.encode() for x in ('x', 'y', 'z', 'nx', 'ny', 'nz', 'u', 'v')) + f'element face {len(P)//3}\nproperty list uchar int vertex_indices\nend_header\n'.encode())
            fh.write(np.hstack([P, N, UV]).astype('<f4').tobytes()); fa = np.zeros(len(P) // 3, dtype=[('n', 'u1'), ('i', '<i4', 3)]); fa['n'] = 3; fa['i'] = np.arange(len(P)).reshape(-1, 3); fh.write(fa.tobytes())
        o = {'type': 'ply', 'filename': str(f)}
        if m == 'screen':
            wp = cv2.imread(str(TEX / 'wallpaper.png')).astype(np.float32)[..., ::-1] / 255
            o['bsdf'] = pbr(rgb('060606'), .12); o['emitter'] = {'type': 'area', 'radiance': {'type': 'bitmap', 'bitmap': mi.Bitmap((wp ** 2.2 * (1.5 if day else .55)).copy()), 'raw': True}}
        elif m == 'bulb': o['bsdf'] = {'type': 'diffuse'}; o['emitter'] = emit((.6, .5, .4) if day else (230, 128, 58))
        elif m == 'bulb_floor': o['bsdf'] = {'type': 'diffuse'}; o['emitter'] = emit((.6, .5, .4) if day else (75, 42, 19))
        else: o['bsdf'] = MAT[m]()
        if kind == 'outside': o.pop('emitter', None)
        d[k] = o
    # outside world: a glowing picture, plus the sun
    img = cv2.imread(str(TEX / f'outside_{mode}.png')).astype(np.float32)[..., ::-1] / 255; img = img ** 2.2 * (8.5 if day else 1.5)
    d['outside'] = {'type': 'rectangle', 'to_world': T().translate([5.6, 4.2, 1.6]).rotate([0, 0, 1], -90).rotate([1, 0, 0], 90).scale([9, 3.9, 1]), 'bsdf': {'type': 'diffuse', 'reflectance': {'type': 'rgb', 'value': 0.}},
        'emitter': {'type': 'area', 'radiance': {'type': 'bitmap', 'bitmap': mi.Bitmap(img[::-1].copy()), 'raw': True}}}
    if day: d['sun'] = {'type': 'sphere', 'center': [5.2, -.55, 3.75], 'radius': .13, 'emitter': emit((7200, 5500, 3600))}
    else: d['strip'] = {'type': 'rectangle', 'to_world': T().translate([.42, 3.12, 1.561]).rotate([1, 0, 0], 180).scale([.70, .008, 1]), 'emitter': emit((60, 34, 15))}
    if kind == 'outside': [d.pop(k, None) for k in ('sun', 'strip')]
    if kind != 'beauty': d['cam']['film']['pixel_format'] = 'rgb'
    return mi.load_dict(d)

def tonemap(x, exposure):
    x = np.maximum(x * exposure, 0); lum = x @ [.2126, .7152, .0722]; x = x * .92 + lum[..., None] * .08
    y = (x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14); y = np.clip(y, 0, 1); return np.where(y <= .0031308, y * 12.92, 1.055 * y ** (1 / 2.4) - .055)

def render(g, mode, scale, passes, spp=4):
    out = np.array(mi.render(scene(g, mode, scale, 32, 'outside'), spp=32)); guides = np.array(mi.render(scene(g, mode, scale, 24, 'guides'), spp=24))
    glow = np.array(mi.render(scene(g, mode, scale, 32, 'glow'), spp=32))
    np.savez(OUT / f'guides-{mode}.npz', glow=glow.astype(np.float32), outside=out.astype(np.float32), al=guides[..., -7:-4].astype(np.float32), nn=guides[..., -4:-1].astype(np.float32), dd=guides[..., -1].astype(np.float32))
    sc = scene(g, mode, scale, spp); t0 = time.time(); acc = 0
    for i in range(passes):
        acc = acc + np.minimum(np.array(mi.render(sc, spp=spp, seed=i + 1)), 14.)  # clamp: kills fireflies, costs almost nothing visible
        if (i + 1) % 6 == 0 or i + 1 == passes: np.save(OUT / f'hdr-{mode}.npy', (acc / (i + 1)).astype(np.float32)); print(mode, i + 1, '/', passes, f'{time.time() - t0:.0f}s', flush=True)

def denoise(hdr, al, nn, dd, outside, levels=5):
    """Edge-aware a-trous filter on the light only: divide out surface colour, smooth, multiply back."""
    a = np.clip(al, .03, 1); light = np.maximum(hdr - outside, 0) / a; n = nn / np.maximum(np.linalg.norm(nn, axis=-1, keepdims=True), 1e-4); d = dd[..., None]
    k = np.array([1, 4, 6, 4, 1]) / 16.; pad = lambda x, q: np.pad(x, ((q, q), (q, q), (0, 0)), mode='edge')
    for lv in range(levels):
        st = 2 ** lv; q = 2 * st; L = np.log1p(light); lum = L.mean(-1, keepdims=True); soft = cv2.GaussianBlur(lum[..., 0], (0, 0), 1.6)[..., None]
        pl, pn, pd, ps = pad(light, q), pad(n, q), pad(d, q), pad(soft, q); acc = np.zeros_like(light); ws = np.zeros_like(lum); hh, ww = lum.shape[:2]
        for i in range(5):
            for j in range(5):
                sl = (slice(i * st, i * st + hh), slice(j * st, j * st + ww)); w = k[i] * k[j] * np.maximum((pn[sl] * n).sum(-1, keepdims=True), 0) ** 48
                w = w * np.exp(-np.abs(pd[sl] - d) / (.012 * d * st + 1e-3) - np.abs(ps[sl] - soft) / (.30 / 1.35 ** lv)); acc += pl[sl] * w; ws += w
        light = np.where(ws > 1e-5, acc / np.maximum(ws, 1e-5), light)
    return light * a + outside

def grade(mode):
    z = np.load(OUT / f'guides-{mode}.npz'); hdr = np.load(OUT / f'hdr-{mode}.npy'); seen = z['outside']
    # the garden is far brighter than the room; expose it separately, as a retouched photo would
    hdr = denoise(hdr, z['al'], z['nn'], z['dd'], np.minimum(z['glow'], 14.)) - seen * (1 - dict(day=.16, night=.55)[mode])
    img = (np.clip(tonemap(hdr, dict(day=.50, night=1.25)[mode]), 0, 1) * 255 + .5).astype(np.uint8)
    cv2.imwrite(str(OUT / f'room-{mode}.png'), img[..., ::-1])

def export(g):
    P, I, n = [], [], 0
    for k, (t, m, kw) in g.items():
        if k in ('wall_front', 'laptop_feet'): continue
        p = np.asarray(t).reshape(-1, 3); u, inv = np.unique(np.round(p, 5), axis=0, return_inverse=True); P.append(u); I.append(inv.ravel() + n); n += len(u)
    P = np.vstack(P); I = np.concatenate(I).astype('<u4'); P = np.vstack([P, [[5.6, -4.8, -2.3], [5.6, 13.2, -2.3], [5.6, 13.2, 5.5], [5.6, -4.8, 5.5]]]); I = np.concatenate([I, np.array([0, 1, 2, 0, 2, 3], '<u4') + n])
    Q = np.stack([P[:, 0], P[:, 2], -P[:, 1]], 1).astype('<f4')  # three.js is Y-up
    (PUB / 'room.bin').write_bytes(Q.tobytes() + I.astype('<u4').tobytes())
    (PUB / 'room.json').write_text(json.dumps(dict(vertices=len(Q), indices=len(I), eye=[0, 1.22, 0], pitch=PITCH, hfov=HFOV, aspect=W / H)))
    print('web mesh', len(Q), 'verts', len(I) // 3, 'tris')

if __name__ == '__main__':
    scale = float(sys.argv[1]) if len(sys.argv) > 1 else .25; passes = int(sys.argv[2]) if len(sys.argv) > 2 else 4; which = sys.argv[3] if len(sys.argv) > 3 else 'both'
    if not (TEX / 'leaf.png').exists() or '--tex' in sys.argv: textures.build()
    g = build(); export(g)
    for mode in (['day', 'night'] if which == 'both' else [which]):
        if '--grade' not in sys.argv: render(g, mode, scale, passes)
        grade(mode)
