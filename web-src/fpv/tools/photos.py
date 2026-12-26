# Builds src/photos.js from CC0 ambientCG photo textures (via itz019/tls-textures and a Godot sample project).
import base64, io, json, math, sys
import numpy as np
from PIL import Image
SRC = '/tmp/claude-0/s/470786727703/scratchpad/texdl/'
OUT = '/tmp/claude-0/s/470786727703/scratchpad/fpv/src/photos.js'
N = 768
def load(n, kind):
    for ext in ('png', 'jpg'):
        try: return np.asarray(Image.open(f'{SRC}{n}.{kind}.{ext}').convert('RGB').resize((N, N), Image.LANCZOS)).astype(np.float32) / 255
        except FileNotFoundError: pass
    raise FileNotFoundError(n)
def enc(a, q=82):
    im = Image.fromarray(np.clip(a * 255 + .5, 0, 255).astype(np.uint8)); b = io.BytesIO(); im.save(b, 'JPEG', quality=q, optimize=True)
    return 'data:image/jpeg;base64,' + base64.b64encode(b.getvalue()).decode()
def lin_avg(a): return [float(((a[..., i]) ** 2.2).mean()) for i in range(3)]
def nrm_from_h(h, s):
    gx = (np.roll(h, 1, 1) - np.roll(h, -1, 1)) * s; gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * s
    n = np.stack([gx, gy, np.ones_like(h)], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True); return n
def combine(nA, nB):  # whiteout blend of two tangent-space normal maps (0..1 encoded)
    a = nA * 2 - 1; b = nB * 2 - 1
    n = np.stack([a[..., 0] + b[..., 0], a[..., 1] + b[..., 1], a[..., 2] * b[..., 2]], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True); return n * .5 + .5
out = {}
def put(name, c, n): out[name] = {'c': enc(c), 'n': enc(n, 88), 'avg': lin_avg(c)}
base = {k: (load(f, 'c'), load(f, 'nm')) for k, f in [('grass', 'grass'), ('asphalt', 'street_asphalt'), ('concrete', 'sidewalk_concrete'), ('brick', 'wall_brick'), ('rust', 'metal_rusty_paint'), ('plaster', 'wall_plaster_dirty')]}
for k, (c, n) in base.items(): put(k, c, n)
u = np.linspace(0, 1, N, endpoint=False)[None, :].repeat(N, 0); v = u.T
rc, rn = base['rust']
lum = (rc * [.3, .59, .11]).sum(-1, keepdims=True)
# painted steel: mostly neutral (vertex colour tints it), keeps the photo's scratches, grime and a little rust
paint = np.clip(lum / lum.mean() * .78, 0, 1) * .85 + rc / rc.mean(axis=(0, 1)) * .78 * .15
put('paint', np.clip(paint, 0, 1), rn)
# corrugated sheet: rusty photo shaded by 10 sine ribs per tile
rib = np.sin(u * 2 * math.pi * 10); h = rib * .5 + .5
shade = (.86 + .14 * np.cos(u * 2 * math.pi * 10 + .9))[..., None]
put('corrugated', np.clip(rc * shade * 1.05, 0, 1), combine(nrm_from_h(h, 7) * .5 + .5, rn))
# shipping container: trapezoid ribs, neutral paint (tinted per container)
t = (u * 8) % 1; trap = np.where(t < .35, 1, np.where(t < .5, 1 - (t - .35) / .15, np.where(t < .85, 0, (t - .85) / .15)))
cs = (.9 - .1 * trap)[..., None]
put('container', np.clip(paint * cs * 1.08, 0, 1), combine(nrm_from_h(trap, 9) * .5 + .5, rn))
# office facade: plaster photo walls + ribbon windows with mullions (4 floors x 8 bays per tile)
pc, pn = base['plaster']
fy = (v * 4) % 1; fx = (u * 8) % 1; fl = np.floor(v * 4); bay = np.floor(u * 8)
rnd = (np.sin(fl * 12.9898 + bay * 78.233) * 43758.5453) % 1
glass = (fy > .3) & (fy < .92); mull = fx < .05
refl = .12 + .25 * (1 - fy) * (.6 + .4 * np.sin(bay * 1.7)) 
lit = rnd > .86
g = np.stack([refl * .85, refl * .95, refl * 1.15], -1); g = np.where(lit[..., None], np.array([.75, .68, .5]) * (.8 + .2 * fy[..., None]), g)
fac = np.where(glass[..., None], np.where(mull[..., None], .35, g), pc * .95)
hh = np.where(glass, np.where(mull, .5, 0.), 1.)
put('facade', np.clip(fac, 0, 1), combine(nrm_from_h(hh, 3) * .5 + .5, np.where(glass[..., None], .5 + np.zeros_like(pn) * 0 + np.array([0, 0, .5]), pn)))
js = '// CC0 photo textures from ambientCG (ambientcg.com), resized; corrugated/container/paint/facade derived from them.\nexport const PHOTOS = ' + json.dumps(out) + ';\n'
open(OUT, 'w').write(js); print('photos.js', len(js) // 1024, 'KB', list(out))
