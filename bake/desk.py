"""Seamless desk top for the page below the room, cut from the same walnut as the 3D desk.
python bake/desk.py <walnut.png from textures.py> public/room/desk.webp"""
import sys, cv2, numpy as np
src, out = sys.argv[1:3]
img = cv2.imread(src).astype(np.float32)[200:1360, 300:2260]

def wrap(a, o, ax):
    a = np.moveaxis(a, ax, 0); n = len(a) - o
    t = np.linspace(0, 1, o, dtype=np.float32).reshape(-1, 1, 1); t = t * t * (3 - 2 * t)
    r = a[:n].copy(); r[:o] = a[n:] * (1 - t) + a[:o] * t
    return np.moveaxis(r, 0, ax)

img = wrap(wrap(img, 160, 0), 360, 1)
broad = cv2.GaussianBlur(np.pad(img, ((200, 200), (200, 200), (0, 0)), 'wrap'), (0, 0), 60)[200:-200, 200:-200]
img -= .75 * (broad - broad.mean((0, 1)))  # flatten broad patches so the repeat does not show
# colour taken from the front edge of the rendered desk, slightly darker so cream text stays readable
img = np.clip(img / img.mean((0, 1)) * np.array([41, 54, 73], np.float32), 0, 255)
print(img.shape, 'brightest bgr', img.max((0, 1)))
cv2.imwrite(out, img.astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 86])
