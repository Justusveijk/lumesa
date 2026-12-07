"""Option 5, expanded: the lamp's switch, then a warm electric-piano chord that blooms like the light.
Variations of the full logo, plus the shorter family members (notification, tiny in-app tick)."""
import mido, subprocess, numpy as np, os, random
from scipy.io import wavfile
from scipy.signal import butter, sosfilt

SF2 = '/usr/share/sounds/sf2/FluidR3_GM.sf2'
SR = 48000
OUT = '/home/claude/intro/chimes5'; os.makedirs(OUT, exist_ok=True)
random.seed(5); rng = np.random.default_rng(5)
EP = 4  # electric piano (Rhodes-style)

def midi(events, path, bpm=120):
    mf = mido.MidiFile(ticks_per_beat=960); tr = mido.MidiTrack(); mf.tracks.append(tr)
    tr.append(mido.MetaMessage('set_tempo', tempo=mido.bpm2tempo(bpm)))
    tick = lambda s: int(round(s * 960 * bpm / 60))
    msgs = []
    for ch, prog in {(e[1], e[2]) for e in events}:
        msgs += [(0, mido.Message('program_change', channel=ch, program=prog)),
                 (0, mido.Message('control_change', channel=ch, control=91, value=80)),
                 (0, mido.Message('control_change', channel=ch, control=64, value=127))]   # sustain pedal down
    for s, ch, prog, note, vel, ln in events:
        msgs += [(tick(s), mido.Message('note_on', channel=ch, note=note, velocity=vel)),
                 (tick(s + ln), mido.Message('note_off', channel=ch, note=note, velocity=0))]
    msgs.sort(key=lambda m: m[0]); last = 0
    for tk, m in msgs: tr.append(m.copy(time=tk - last)); last = tk
    mf.save(path)

def synth(events, tail=3.0):
    mid = '/tmp/c5.mid'; raw = '/tmp/c5.wav'
    midi(events + [(max(e[0] + e[5] for e in events) + tail, 15, 0, 0, 0, 0.01)], mid)
    subprocess.run(['fluidsynth', '-ni', '-q', '-g', '0.9', '-r', str(SR), '-F', raw, SF2, mid], check=True, capture_output=True)
    a = wavfile.read(raw)[1].astype(np.float64) / 32768
    return a if a.ndim == 2 else np.stack([a, a], 1)

def lp(x, f, o=2): return sosfilt(butter(o, f, 'low', fs=SR, output='sos'), x, axis=0)

def lamp_click(level=1.0, hum=True, length=0.6):
    """The switch: a small dry click, a faint 100 Hz warmth as the bulb catches."""
    n = int(length * SR); out = np.zeros((n, 2))
    k = int(0.04 * SR); tt = np.arange(k) / SR
    click = sosfilt(butter(2, [900, 6000], 'band', fs=SR, output='sos'), rng.standard_normal(k)) * np.exp(-tt * 240) * 0.5
    thump = np.sin(2 * np.pi * 140 * tt) * np.exp(-tt * 90) * 0.25          # the body of the switch
    out[:k] += np.stack([click + thump, click + thump], 1) * level
    if hum:
        th = np.arange(n) / SR
        h = sum(np.sin(2 * np.pi * 100 * m * th) / m ** 1.3 for m in range(1, 6)) * (1 - np.exp(-th * 40)) * np.exp(-th * 6) * 0.03
        out += np.stack([h, h], 1) * level
    return out

def warmth(a, trem_hz=4.2, trem=0.06, drive=1.6):
    """A touch of the Rhodes' own wobble (stereo tremolo) and soft tape saturation."""
    t = np.arange(len(a)) / SR
    a = a * np.stack([1 - trem * (0.5 + 0.5 * np.sin(2*np.pi*trem_hz*t)), 1 - trem * (0.5 + 0.5 * np.sin(2*np.pi*trem_hz*t + np.pi))], 1)
    return np.tanh(a * drive) / np.tanh(drive)

def finish(a, name, sr_out=SR, fade=0.35, max_len=3.4):
    start = np.argmax(np.abs(a).max(1) > 1e-3); a = a[max(0, start - int(0.004 * SR)):]
    end = len(a) - np.argmax(np.abs(a[::-1]).max(1) > 1.5e-3); a = a[:min(end, int(max_len * SR))]
    f = int(fade * SR); a[-f:] *= np.linspace(1, 0, f)[:, None] ** 2
    a = a / np.abs(a).max() * 10 ** (-1 / 20)
    if sr_out != SR:
        from scipy.signal import resample_poly; a = resample_poly(a, sr_out, SR, axis=0)
    wavfile.write(f'{OUT}/{name}.wav', sr_out, (np.clip(a, -1, 1) * 32767).astype(np.int16))
    return a

def place(base, add, at):
    i = int(at * SR); n = max(len(base), i + len(add))
    base = np.pad(base, ((0, n - len(base)), (0, 0))); base[i:i + len(add)] += add; return base

def roll(notes, at, vels, gap, ln):
    return [(at + i * gap + random.uniform(-0.006, 0.006), 0, EP, n, v, ln) for i, (n, v) in enumerate(zip(notes, vels))]

def logo(chord_events, click_level=1.0, lowpass=5500, tail=3.0, drive=1.6):
    a = warmth(lp(synth(chord_events, tail), lowpass), drive=drive)
    return place(lamp_click(click_level), a, 0.0)

# The A major 9 chord from option 5: A, E, G#, B, C# with E on top
A9 = [57, 64, 68, 71, 73]

# 5A: option 5, refined. A soft low A under it, a slower, warmer bloom, the Rhodes wobble
finish(logo(roll([45] + A9, 0.10, [40, 50, 54, 56, 58, 60], 0.055, 2.6) + roll([76], 0.46, [54], 0, 2.2)), '5A-refined', fade=0.9)

# 5B: with a lift. After the bloom, the top note steps up (E to F#), as if the light glows a little brighter
finish(logo(roll([45] + A9, 0.10, [40, 50, 54, 56, 58, 60], 0.055, 2.8) + roll([76], 0.46, [52], 0, 0.5) + roll([78], 0.78, [58], 0, 2.2)), '5B-lift', fade=0.9, max_len=3.6)

# 5C: lower and warmer. The same chord an octave down, rolled slower, darker
finish(logo(roll([33, 45, 52, 56, 59, 61], 0.10, [42, 48, 52, 54, 56, 58], 0.07, 3.0) + roll([64], 0.55, [52], 0, 2.4), lowpass=3800, tail=3.4), '5C-lower-warmer', fade=1.0, max_len=3.8)

# 5D: breathing. The light warms up in two steps: the low half of the chord, then the top half a beat later
finish(logo(roll([45, 57, 64], 0.10, [42, 52, 54], 0.04, 2.8) + roll([68, 71, 73, 76], 0.48, [54, 56, 58, 56], 0.045, 2.4)), '5D-breathing', fade=0.9, max_len=3.6)

# The family, built on 5A:
# notification: quicker roll, fewer notes, a little higher so it reads on a phone speaker; about 1.6 s
finish(logo(roll([57, 64, 68, 71, 76], 0.08, [56, 60, 62, 64, 66], 0.035, 1.2), click_level=0.8, lowpass=7000, tail=1.2),
       '5A-notification', sr_out=44100, fade=0.6, max_len=1.7)
# tiny in-app sound (e.g. when your picks are ready): the click and one soft note
finish(logo(roll([69, 76], 0.06, [50, 44], 0.02, 0.5), click_level=0.7, lowpass=7000, tail=0.5), '5A-tiny', fade=0.3, max_len=0.7)

for f in sorted(os.listdir(OUT)):
    sr, a = wavfile.read(f'{OUT}/{f}'); print(f, round(len(a) / sr, 2), 's')
