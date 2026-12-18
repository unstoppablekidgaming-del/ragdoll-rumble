#!/usr/bin/env python3
"""Synthesizes every Ragdoll Rumble sound effect from scratch (no samples, nothing from Roblox).
Writes <name>.ogg next to this script. Needs numpy and ffmpeg.  Run:  python3 make_sounds.py"""
import math, os, subprocess, wave
import numpy as np

SR = 44100
OUT = os.path.dirname(os.path.abspath(__file__))
rng = np.random.default_rng(7)

def t_(d): return np.arange(int(SR * d)) / SR
def noise(d): return rng.uniform(-1, 1, int(SR * d))
def env(d, a=0.002, decay=8.0):
    t = t_(d); e = np.exp(-t * decay)
    na = max(1, int(SR * a)); e[:na] *= np.linspace(0, 1, na)
    return e
def biquad(x, kind, f, q=0.707):
    w = 2 * math.pi * f / SR; al = math.sin(w) / (2 * q); c = math.cos(w)
    if kind == 'lp': b = [(1 - c) / 2, 1 - c, (1 - c) / 2]
    elif kind == 'hp': b = [(1 + c) / 2, -(1 + c), (1 + c) / 2]
    else: b = [al, 0, -al]  # band
    a = [1 + al, -2 * c, 1 - al]
    b = [v / a[0] for v in b]; a1, a2 = a[1] / a[0], a[2] / a[0]
    y = np.zeros_like(x); x1 = x2 = y1 = y2 = 0.0
    for i, v in enumerate(x):
        o = b[0] * v + b[1] * x1 + b[2] * x2 - a1 * y1 - a2 * y2
        x2, x1, y2, y1 = x1, v, y1, o; y[i] = o
    return y
def sweep(f0, f1, d, shape='sin', curve=2.0):
    t = t_(d); k = (t / d) ** (1 / curve)
    f = f0 + (f1 - f0) * k
    ph = 2 * math.pi * np.cumsum(f) / SR
    if shape == 'sin': return np.sin(ph)
    if shape == 'sq': return np.sign(np.sin(ph)) * 0.6
    if shape == 'saw': return 2 * ((ph / (2 * math.pi)) % 1) - 1
    if shape == 'tri': return 2 * np.abs(2 * ((ph / (2 * math.pi)) % 1) - 1) - 1
def pad(x, d):
    n = int(SR * d)
    return np.concatenate([x, np.zeros(max(0, n - len(x)))])[:n] if n > len(x) else x
def mix(*parts):
    n = max(len(p) for p in parts); out = np.zeros(n)
    for p in parts: out[:len(p)] += p
    return out
def delay(x, ms, g):
    n = int(SR * ms / 1000); y = np.concatenate([x, np.zeros(n * 4)])
    for k in range(1, 4): y[n * k:n * k + len(x)] += x * (g ** k)
    return y
def sat(x, k=2.0): return np.tanh(x * k) / np.tanh(k)

S = {}
# hits
S['punch'] = mix(sweep(160, 50, .18) * env(.18, .001, 22) * 1.0, biquad(noise(.06), 'lp', 2500) * env(.06, .0005, 60) * .8)
S['punchHeavy'] = sat(mix(sweep(120, 35, .32) * env(.32, .001, 12) * 1.2, biquad(noise(.12), 'lp', 1800) * env(.12, .0005, 35)), 2.5)
S['hurt'] = mix(biquad(noise(.12), 'band', 900, 1.2) * env(.12, .001, 30) * 1.4, sweep(220, 90, .1) * env(.1, .001, 30) * .5)
S['die'] = sat(mix(sweep(140, 30, .55) * env(.55, .001, 6), biquad(noise(.35), 'lp', 700) * env(.35, .002, 9) * .9), 2)
S['crush'] = sat(mix(biquad(noise(.4), 'lp', 900) * env(.4, .001, 10) * 1.2, sweep(90, 30, .35) * env(.35, .001, 9)), 2.2)
S['splat'] = mix(biquad(noise(.2), 'band', 600, .8) * env(.2, .001, 18) * 1.5, biquad(noise(.08), 'hp', 3000) * env(.08, .001, 40) * .4)
# movement
S['jump'] = sweep(260, 620, .12, 'tri') * env(.12, .002, 18) * .5
S['land'] = mix(biquad(noise(.09), 'lp', 600) * env(.09, .001, 40), sweep(110, 50, .08) * env(.08, .001, 40) * .6)
S['bounce'] = sweep(140, 700, .22, 'sin', .6) * env(.22, .002, 10) * .8
S['whoosh'] = biquad(noise(.28), 'band', 1100, .9) * np.sin(np.linspace(0, math.pi, int(SR * .28))) ** 2 * 1.4
# blades and metal
S['slash'] = mix(biquad(noise(.22), 'band', 3200, 1.5) * np.sin(np.linspace(0, math.pi, int(SR * .22))) ** 3 * 1.6,
                 sweep(2400, 900, .22) * env(.22, .01, 12) * .15)
def metal(f, d, dec):
    t = t_(d); x = sum(np.sin(2 * math.pi * f * r * t) * a for r, a in [(1, 1), (2.76, .6), (5.4, .4), (8.9, .25)])
    return x * env(d, .0005, dec) * .5
S['clang'] = mix(metal(820, .6, 7), biquad(noise(.03), 'hp', 4000) * env(.03, .0005, 80) * .6)
S['parry'] = mix(metal(1250, .8, 5), sweep(2000, 4000, .2) * env(.2, .001, 12) * .2)
S['saw'] = sweep(180, 160, .5, 'saw') * env(.5, .01, 3) * .3 + biquad(noise(.5), 'band', 2600, 2) * env(.5, .01, 3) * .3
# glass / ice
def shards(d, n, lo, hi):
    out = np.zeros(int(SR * d))
    for _ in range(n):
        st = int(rng.uniform(0, d * .6) * SR); f = rng.uniform(lo, hi); L = int(SR * .12)
        seg = np.sin(2 * math.pi * f * t_(.12)) * env(.12, .0005, 40) * rng.uniform(.2, .5)
        out[st:st + L] += seg[:len(out) - st]
    return out
S['shatter'] = mix(shards(.6, 26, 2500, 7000), biquad(noise(.25), 'hp', 3000) * env(.25, .001, 14) * .7)
S['freeze'] = mix(shards(.5, 14, 3000, 8000) * .8, sweep(1800, 600, .45, 'sin') * env(.45, .05, 5) * .2)
# guns
def gunshot(body, crack, tail, f0):
    return sat(mix(biquad(noise(crack), 'hp', 1800) * env(crack, .0003, 70) * 1.2,
                   biquad(noise(body), 'lp', 2200) * env(body, .0005, 18) * 1.0,
                   sweep(f0, 40, body) * env(body, .0005, 20) * .9,
                   biquad(noise(tail), 'lp', 700) * env(tail, .01, 6) * .25), 2.4)
S['shot'] = gunshot(.22, .05, .5, 180)
S['shotBig'] = gunshot(.4, .07, .9, 120)
S['rocket'] = mix(biquad(noise(.7), 'band', 500, .7) * env(.7, .03, 3.5) * 1.3, sweep(300, 120, .7, 'saw') * env(.7, .02, 4) * .2)
S['flame'] = biquad(noise(.5), 'lp', 1200) * env(.5, .05, 3) * 1.1
S['zap'] = mix(sweep(1600, 300, .25, 'sq') * env(.25, .001, 10) * .5, biquad(noise(.25), 'hp', 5000) * env(.25, .001, 18) * .4)
S['hole'] = sweep(500, 40, 1.0, 'sin', .5) * env(1.0, .2, 2) * .9 + biquad(noise(1.0), 'lp', 300) * env(1.0, .3, 2) * .6
# explosions
def boom(d, cut, k):
    return sat(mix(biquad(noise(d), 'lp', cut) * env(d, .001, k) * 1.5, sweep(90, 25, d) * env(d, .001, k * .8) * 1.2,
                   biquad(noise(.05), 'hp', 2000) * env(.05, .0005, 60) * .5), 3)
S['boom'] = delay(boom(1.3, 900, 3.5), 90, .25)
# ui and pickups
def chime(notes, step, dec=9, shape='tri', vol=.45):
    out = []
    for i, f in enumerate(notes):
        out.append(np.concatenate([np.zeros(int(SR * step * i)), sweep(f, f, .35, shape) * env(.35, .003, dec) * vol]))
    return mix(*out)
S['pickup'] = chime([660, 990], .05)
S['coin'] = chime([988, 1319], .07, 8, 'sq', .25)
S['tick'] = sweep(1800, 1800, .03, 'sq') * env(.03, .0005, 120) * .35
S['button'] = mix(sweep(900, 700, .06, 'tri') * env(.06, .001, 50) * .5, biquad(noise(.01), 'hp', 3000) * env(.01, .0005, 200) * .2)
S['go'] = delay(chime([523, 659, 784, 1047], .06, 6, 'saw', .22), 120, .3)
S['win'] = delay(chime([392, 523, 659, 784, 1047], .11, 4, 'tri', .4), 160, .35)
S['crate'] = mix(biquad(noise(.15), 'lp', 1500) * env(.15, .001, 25), sweep(200, 90, .12) * env(.12, .001, 30) * .5)
S['drop'] = delay(mix(sweep(1400, 300, .6, 'sin', .6) * env(.6, .01, 4) * .35, chime([784, 1175], .08, 6, 'sin', .2)), 140, .3)
S['kc'] = mix(sweep(80, 40, 1.2) * env(1.2, .01, 2) * .9, biquad(noise(1.2), 'band', 300, 2) * env(1.2, .2, 2) * .5)

def write(name, x):
    x = np.asarray(x, dtype=np.float64)
    pk = np.max(np.abs(x)) or 1
    x = x / pk * 0.89
    fade = min(len(x), int(SR * .01)); x[-fade:] *= np.linspace(1, 0, fade)
    wav = os.path.join(OUT, name + '.wav')
    with wave.open(wav, 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((x * 32767).astype('<i2').tobytes())
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', wav, '-c:a', 'libvorbis', '-q:a', '5', os.path.join(OUT, name + '.ogg')], check=True)
    os.remove(wav)

if __name__ == '__main__':
    for n, x in S.items():
        write(n, x)
    print(len(S), 'sounds written to', OUT)
