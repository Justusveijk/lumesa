"""Lumesa chime options, played on sampled instruments (FluidR3 soundfont) instead of pure tones.
Same three-note idea everywhere (Lu - me - sa: up a fifth, settle one step down), so only the instrument changes."""
import mido, subprocess, numpy as np, os, random
from scipy.io import wavfile
from scipy.signal import butter, sosfilt, resample_poly

SF2 = '/usr/share/sounds/sf2/FluidR3_GM.sf2'
SR = 48000
OUT = '/home/claude/intro/chimes'; os.makedirs(OUT, exist_ok=True)
random.seed(3); rng = np.random.default_rng(3)

def midi(events, path, tempo_bpm=120):
    """events: (seconds, channel, program, note, velocity, length_s)"""
    mf = mido.MidiFile(ticks_per_beat=960); tr = mido.MidiTrack(); mf.tracks.append(tr)
    tr.append(mido.MetaMessage('set_tempo', tempo=mido.bpm2tempo(tempo_bpm)))
    sec2tick = lambda s: int(round(s * 960 * tempo_bpm / 60))
    msgs = []
    for ch, prog in {(e[1], e[2]) for e in events}:
        msgs.append((0, mido.Message('program_change', channel=ch, program=prog)))
        msgs.append((0, mido.Message('control_change', channel=ch, control=91, value=70)))   # room
    for s, ch, prog, note, vel, ln in events:
        msgs.append((sec2tick(s), mido.Message('note_on', channel=ch, note=note, velocity=vel)))
        msgs.append((sec2tick(s + ln), mido.Message('note_off', channel=ch, note=note, velocity=0)))
    msgs.sort(key=lambda m: m[0]); last = 0
    for tick, m in msgs: tr.append(m.copy(time=tick - last)); last = tick
    mf.save(path)

def render(events, name, lowpass=None, tail=3.0, extra=None):
    mid = f'/tmp/{name}.mid'; raw = f'/tmp/{name}.raw.wav'
    midi(events + [(max(e[0] + e[5] for e in events) + tail, 15, 0, 0, 0, 0.01)], mid)
    subprocess.run(['fluidsynth', '-ni', '-q', '-g', '0.9', '-r', str(SR), '-F', raw, SF2, mid], check=True, capture_output=True)
    sr, a = wavfile.read(raw); a = a.astype(np.float64) / 32768
    if a.ndim == 1: a = np.stack([a, a], 1)
    if lowpass: a = sosfilt(butter(2, lowpass, 'low', fs=SR, output='sos'), a, axis=0)
    if extra is not None:
        n = max(len(a), len(extra)); a = np.pad(a, ((0, n - len(a)), (0, 0))); a[:len(extra)] += extra
    # trim the silence before the first sound, fade the tail
    start = np.argmax(np.abs(a).max(1) > 1e-3); a = a[max(0, start - int(0.005 * SR)):]
    end = len(a) - np.argmax(np.abs(a[::-1]).max(1) > 2e-3); a = a[:end]
    f = int(0.25 * SR); a[-f:] *= np.linspace(1, 0, f)[:, None]
    a = a / np.abs(a).max() * 10 ** (-1 / 20)
    wavfile.write(f'{OUT}/{name}.wav', SR, (a * 32767).astype(np.int16))
    return a

def human(t):  # tiny timing differences so it sounds played, not programmed
    return max(0.0, 0.02 + t + random.uniform(-0.008, 0.008))

E, B, A = 64, 71, 69                       # E4, B4, A4
GAPS = (0.0, 0.17, 0.38)
def motif(ch, prog, octave=0, vels=(58, 66, 74), ln=(0.25, 0.25, 1.8)):
    return [(human(g), ch, prog, n + 12 * octave, v, l) for g, n, v, l in zip(GAPS, (E, B, A), vels, ln)]
def chord(ch, prog, at, notes, vel=34, ln=2.0, roll=0.025):
    return [(at + i * roll, ch, prog, n, vel, ln) for i, n in enumerate(notes)]

# 1. soft piano, the melody with a quiet A chord under the last note
render(motif(0, 0, 0, (50, 58, 66)) + chord(1, 0, GAPS[2] + 0.01, [45, 52, 61], 30), '1-soft-piano', lowpass=4200)
# 2. electric piano (Rhodes): warm, a little jazz bar
render(motif(0, 4, 0, (70, 78, 86)) + chord(1, 4, GAPS[2] + 0.01, [45, 52, 61, 68], 44), '2-electric-piano', lowpass=6000)
# 3. marimba: wooden and round, cuts through a noisy room
render(motif(0, 12, 1, (84, 92, 100), (0.2, 0.2, 0.6)) + chord(1, 12, GAPS[2] + 0.02, [57, 64], 62, 0.6), '3-marimba', lowpass=7000)
# 4. vibraphone, soft: a late-night lounge glow
render(motif(0, 11, 1, (54, 62, 70), (0.3, 0.3, 2.2)) + chord(1, 11, GAPS[2] + 0.01, [57, 61, 64], 36, 2.2), '4-vibraphone', lowpass=6500)

# 5. the lamp: the click of the switch, then a warm rolled chord blooms like the light (no melody)
n = int(0.04 * SR); tt = np.arange(n) / SR
click = sosfilt(butter(2, [900, 6000], 'band', fs=SR, output='sos'), rng.standard_normal(n)) * np.exp(-tt * 240) * 0.5
hum_n = int(0.5 * SR); th = np.arange(hum_n) / SR
hum = sum(np.sin(2 * np.pi * 100 * k * th) / k ** 1.3 for k in range(1, 6)) * np.exp(-th * 7) * 0.03
lamp = np.zeros((hum_n, 2)); lamp[:n] += np.stack([click, click], 1); lamp += np.stack([hum, hum], 1)
render(chord(0, 4, 0.09, [57, 64, 68, 71, 73], 56, 2.4, 0.05) + [(0.42, 1, 4, 76, 52, 1.8)], '5-lamp-and-chord', lowpass=6000, extra=lamp)

# 6. the lamp click, then the three notes on electric piano (both ideas together)
render([(e[0] + 0.12, *e[1:]) for e in motif(0, 4, 0, (70, 78, 86)) + chord(1, 4, GAPS[2] + 0.01, [45, 52, 61, 68], 44)],
       '6-lamp-then-notes', lowpass=6000, extra=lamp)
print(sorted(os.listdir(OUT)))
