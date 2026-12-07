"""Sound for the Lumesa intro: restaurant murmur that hushes, the lamp's flicker, and the Lumesa chime.
Also writes the chime and a short notification version on their own."""
import numpy as np, subprocess, tempfile, os, random, sys
from scipy.io import wavfile
from scipy.signal import butter, sosfilt, fftconvolve, resample_poly

SR = 48000
rng = np.random.default_rng(7); random.seed(7)
OUT = sys.argv[1] if len(sys.argv) > 1 else '/home/claude/intro'

# timeline, kept in step with scene.html
T1, FLICK, ARC, DIM, HOLD = 0.8, 1.0, 2.6, 0.7, 2.0
T2 = T1 + FLICK; T3 = T2 + ARC; T4 = T3 + DIM; DUR = T4 + HOLD
PULSES = [(0.00,0.06,0.7),(0.12,0.15,0.35),(0.24,0.33,0.9),(0.40,0.43,0.5),(0.52,0.56,0.25),(0.62,99,1.0)]

def lp(x, f, order=4): return sosfilt(butter(order, f, 'low', fs=SR, output='sos'), x, axis=0)
def hp(x, f, order=2): return sosfilt(butter(order, f, 'high', fs=SR, output='sos'), x, axis=0)
def bp(x, lo, hi): return sosfilt(butter(2, [lo, hi], 'band', fs=SR, output='sos'), x, axis=0)
def db(v): return 10 ** (v / 20)
def seg(t, a, b): return np.clip((t - a) / (b - a), 0, 1)
def ease(x): return -(np.cos(np.pi * x) - 1) / 2

def reverb(seconds, bright=5000, stereo=True):
    n = int(seconds * SR); t = np.arange(n) / SR
    ch = [lp(rng.standard_normal(n) * np.exp(-t * 6.9 / seconds), bright) for _ in range(2 if stereo else 1)]
    ir = np.stack(ch, 1); ir[:int(0.004*SR)] *= np.linspace(0, 1, int(0.004*SR))[:, None]
    return ir / np.sqrt((ir ** 2).sum(0))

def wet(x, ir, mix):
    """x mono or stereo -> stereo with reverb"""
    if x.ndim == 1: x = np.stack([x, x], 1)
    y = np.stack([fftconvolve(x[:, c], ir[:, c])[:len(x)] for c in range(2)], 1)
    return x * (1 - mix) + y * mix

N = int(DUR * SR); t = np.arange(N) / SR
mix = np.zeros((N, 2))

# ---------- 1. the room: many quiet voices, far away
LINES_EN = ["Did you already order?", "I think I will have the pasta, actually.", "No way, really? That is amazing.",
    "We should come here more often.", "What are you drinking?", "Can I try a bit of yours?", "Honestly I cannot decide.",
    "It was so good last time.", "Shall we share a starter?", "Wait, tell me everything.", "That sounds lovely."]
LINES_NL = ["Wat neem jij?", "Ik twijfel nog tussen de vis en de risotto.", "Nee joh, echt waar?", "Zullen we een fles wijn delen?",
    "Dit is echt heel lekker.", "Ik heb zo'n honger.", "Hoe was je weekend eigenlijk?", "Dat moet je echt proberen.",
    "Proost!", "Mag ik even proeven?", "We moeten hier vaker komen."]
VOICES = [('en-gb', 'f2'), ('en-us', 'm3'), ('nl', 'f3'), ('nl', 'm1'), ('en-gb', 'm2'), ('nl', 'f1'), ('en-us', 'f4'), ('nl', 'm4'),
          ('en-gb', 'f5'), ('nl', 'm2'), ('en-us', 'm1'), ('nl', 'f2')]

def speak(text, voice, variant, speed, pitch):
    with tempfile.NamedTemporaryFile(suffix='.wav', delete=False) as f: path = f.name
    subprocess.run(['espeak-ng', '-v', f'{voice}+{variant}', '-s', str(speed), '-p', str(pitch), '-w', path, text], check=True, capture_output=True)
    sr, a = wavfile.read(path); os.unlink(path)
    a = a.astype(np.float64) / 32768
    return resample_poly(a, SR, sr)

room = np.zeros((N, 2))
for i, (v, var) in enumerate(VOICES):
    track = np.zeros(N); pos = rng.uniform(-0.6, 0.3)
    lines = LINES_NL if v == 'nl' else LINES_EN
    while pos < DUR:
        s = speak(random.choice(lines), v, var, random.randint(150, 195), random.randint(30, 70))
        a = int(max(pos, 0) * SR); b = min(N, a + len(s))
        if b > a: track[a:b] += s[:b - a] * (1 if pos >= 0 else 1)
        pos += len(s) / SR + rng.uniform(0.25, 1.1)
    # far away: muffled and low, each voice its own place in the room
    track = lp(hp(track, 160), rng.uniform(1100, 1700)) * db(rng.uniform(-6, 0))
    pan = rng.uniform(-0.8, 0.8)
    room += np.stack([track * np.sqrt((1 - pan) / 2), track * np.sqrt((1 + pan) / 2)], 1)

# glasses and cutlery
for _ in range(11):
    at = rng.uniform(0.05, T2 + 0.6); a = int(at * SR); n = int(0.5 * SR)
    tt = np.arange(n) / SR
    if rng.random() < 0.5:   # a glass touching a glass
        f0 = rng.uniform(2200, 3400)
        s = (np.sin(2*np.pi*f0*tt) + 0.4*np.sin(2*np.pi*f0*2.71*tt)) * np.exp(-tt * rng.uniform(9, 14))
    else:                    # a fork on a plate
        s = bp(rng.standard_normal(n), 2500, 7000) * np.exp(-tt * 60) * 0.8
    s *= db(rng.uniform(-14, -7)); pan = rng.uniform(-0.7, 0.7)
    b = min(N, a + n); room[a:b] += np.stack([s[:b-a] * (1 - pan) / 2 * 1.4, s[:b-a] * (1 + pan) / 2 * 1.4], 1)

room += np.stack([lp(rng.standard_normal(N), 400), lp(rng.standard_normal(N), 400)], 1) * 0.02   # room tone
room = wet(room, reverb(1.3, 3500), 0.45)
room /= np.abs(room).max()
# the room hushes as your light comes on
hush = 1 - ease(seg(t, T1 + 0.2, T2 + 1.5)) * 0.97
fadein = ease(seg(t, 0, 0.35))
mix += room * db(-9) * (hush * fadein)[:, None]

# ---------- 2. the lamp: a click on each flicker, a faint warm hum while it is on
def level(u):
    out = np.zeros_like(u)
    for a, b, l in PULSES:
        m = (u >= a) & (u < b); out[m] = l
    return out
L = level(t - T1)
hum = sum(np.sin(2*np.pi*100*k*t) / k**1.3 for k in range(1, 7))
hum = lp(hum, 900) * lp(L, 60, 2)
hum *= (1 - 0.85 * ease(seg(t, T2 + 0.2, T2 + 1.4)))       # settles down once it has caught
lamp = np.stack([hum, hum], 1) * db(-30)
for a, b, l in PULSES:                                       # the click when the bulb catches
    i = int((T1 + a) * SR); n = int(0.03 * SR)
    c = bp(rng.standard_normal(n), 900, 6000) * np.exp(-np.arange(n) / SR * 260) * (0.5 + 0.5 * l)
    lamp[i:i+n] += np.stack([c, c], 1) * db(-14)
mix += wet(lamp, reverb(0.6, 6000), 0.25)

# ---------- 3. a soft warm swell under the camera move
sw = np.zeros(N)
for f, g in ((110, 1), (164.8, 0.6), (220, 0.45), (277.2, 0.25)):
    sw += g * np.sin(2*np.pi*f*t + rng.uniform(0, 6))
sw = lp(sw, 700) * ease(seg(t, T2 - 0.2, T3 + 0.3)) * (1 - ease(seg(t, T4 - 0.1, DUR)))
mix += np.stack([sw, sw], 1) * db(-31)

# ---------- 4. the Lumesa chime: three soft glass notes, Lu - me - sa (E5, B5, settling on A5)
def glass(f0, dur=2.4, vel=1.0):
    n = int(dur * SR); tt = np.arange(n) / SR
    parts = [(1.0, 1.0, 1.6), (2.0, 0.32, 0.9), (3.0, 0.10, 0.55), (4.17, 0.06, 0.35), (0.5, 0.16, 1.4)]
    s = sum(g * np.sin(2*np.pi*f0*r*tt) * np.exp(-tt / d) for r, g, d in parts)
    att = int(0.006 * SR); s[:att] *= np.linspace(0, 1, att)
    return s * vel

def chime(gaps=(0.0, 0.16, 0.36), notes=(659.26, 987.77, 880.0), vels=(0.75, 0.85, 1.0), tail=2.4):
    n = int((gaps[-1] + tail) * SR); out = np.zeros(n)
    for g, f, v in zip(gaps, notes, vels):
        s = glass(f, tail, v); i = int(g * SR); out[i:i+len(s)] += s[:n-i]
    st = np.stack([out, out], 1)
    st = wet(st, reverb(1.8, 7000), 0.32)
    return st / np.abs(st).max()

CHIME = os.environ.get('CHIME')
C = chime() if not CHIME else (lambda r: (r[1].astype(np.float64) / 32768))(wavfile.read(CHIME)) if CHIME != 'none' else np.zeros((1, 2))
ci = int((T4 - 0.45) * SR)
m = min(N - ci, len(C)); mix[ci:ci+m] += C[:m] * db(-6)

# ---------- master: gentle limit, short fade at the very end
mix *= (1 - ease(seg(t, DUR - 0.25, DUR)))[:, None]
peak = np.abs(mix).max(); mix = np.tanh(mix / peak * 1.2) / np.tanh(1.2) * db(-1.5)
wavfile.write(f'{OUT}/intro-audio.wav', SR, (mix * 32767).astype(np.int16))

# the chime on its own, and the notification version (quicker, iOS wants a short .wav)
full = chime(); wavfile.write(f'{OUT}/lumesa-chime.wav', SR, (full * db(-1) * 32767).astype(np.int16))
note = chime(gaps=(0.0, 0.11, 0.25), tail=1.3)
fade = np.ones(len(note)); fade[-int(0.3*SR):] = np.linspace(1, 0, int(0.3*SR))
note = note * fade[:, None]
wavfile.write(f'{OUT}/lumesa-notification.wav', 44100, (resample_poly(note, 44100, SR, axis=0) * db(-1) * 32767).astype(np.int16))
print('audio', round(DUR, 2), 's')
