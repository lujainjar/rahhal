# The quiet music under the film of the Dead Sea: an oud, a warm low sound and a soft drum, in the maqam of D. Made with numbers only, nobody's recording.
#   python3 tools/make-sea-music.py      writes public/sfx/sea-film.mp3 (needs numpy, scipy, ffmpeg)
import numpy as np, subprocess, os
from scipy.signal import fftconvolve, butter, sosfilt
SR = 44100; T = 112; N = SR * T; rng = np.random.default_rng(11); mix = np.zeros((2, N + SR * 8)); wet = np.zeros_like(mix)
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
def put(x, t, g, pan=0, rev=.5):
    i = int(t * SR); x = x * g; l, r = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
    for c, q in ((0, l), (1, r)): mix[c, i:i + len(x)] += x * q; wet[c, i:i + len(x)] += x * q * rev
def oud(m, d=2.6, hard=.5):
    f = hz(m); n = int(SR * d); out = np.zeros(n)
    for det in (-.0016, .0018):   # two strings for every note
        p = SR / (f * (1 + det)); k = int(p); frac = p - k; b = rng.uniform(-1, 1, k + 2); b = np.convolve(b, np.ones(int(3 + 6 * (1 - hard))) / (3 + 6 * (1 - hard)), 'same'); y = np.zeros(n); y[:k + 2] = b * np.hanning(k + 2) ** .25; damp = .9965 - .0012 * (m - 50) / 12
        for s in range(k + 2, n, k): # the string, one length after the other
            e = min(n, s + k); j = np.arange(s, e); y[s:e] = damp * ((1 - frac) * .5 * (y[j - k] + y[j - k - 1]) + frac * .5 * (y[j - k - 1] + y[j - k - 2]))
        out += y
    body = sosfilt(butter(2, [90, 3800], 'band', fs=SR, output='sos'), out) + .5 * sosfilt(butter(2, [150, 420], 'band', fs=SR, output='sos'), out); body *= np.minimum(1, np.linspace(0, 400, n)) * np.linspace(1, 0, n) ** .6; return body / (abs(body).max() + 1e-9)
def pad(ms, d):
    n = int(SR * d); t = np.arange(n) / SR; x = np.zeros(n)
    for m in ms:
        for det in (-.004, 0, .0045): f = hz(m) * (1 + det); ph = rng.random() * 6.28; x += sum(np.sin(2 * np.pi * f * k * t + ph * k) / k ** 1.9 for k in range(1, 7)) * (1 + .12 * np.sin(2 * np.pi * (.11 + .05 * rng.random()) * t + ph))
    return x / abs(x).max() * np.minimum(1, t / (d * .32)) * np.minimum(1, (d - t) / (d * .36))
def drum(d=1.1): n = int(SR * d); t = np.arange(n) / SR; return np.sin(2 * np.pi * (62 * t + 9 * (1 - np.exp(-t * 24)))) * np.exp(-t * 5.5) + .12 * sosfilt(butter(2, 700, fs=SR, output='sos'), rng.standard_normal(n)) * np.exp(-t * 30)
def breath(ms, each):   # a reed flute far away
    n = int(SR * each * len(ms)); f = np.repeat([hz(m) for m in ms], int(SR * each))[:n]; f = np.convolve(np.pad(f, 3000, 'edge'), np.ones(3000) / 3000, 'same')[3000:-3000][:n]; t = np.arange(len(f)) / SR; ph = 2 * np.pi * np.cumsum(f * (1 + .005 * np.sin(2 * np.pi * 4.7 * t))) / SR
    air = sosfilt(butter(2, [700, 3000], 'band', fs=SR, output='sos'), rng.standard_normal(len(f))); x = np.sin(ph) + .28 * np.sin(2 * ph) + .1 * np.sin(3 * ph) + .22 * air; L = len(f) / SR; return x * np.minimum(1, t / .9) * np.minimum(1, (L - t) / 1.6) / 1.5
# D minor with a little of Hijaz on A: D E F G A Bb C# D
bar = 7.0; chords = [(38, 45, 50, 57), (38, 45, 53, 57), (34, 46, 53, 58), (43, 50, 55, 58), (45, 52, 57, 61), (38, 45, 50, 57), (34, 46, 50, 58), (36, 48, 52, 60)]
for b in range(16): put(pad(chords[b % 8], bar * 1.55), b * bar, .085 if b else .06, 0, .7)
S = [[(0, 62), (1.2, 65), (1.9, 64), (2.6, 62), (4.4, 57)], [(.4, 69), (1.5, 67), (2.1, 65), (2.8, 64), (3.4, 65), (5, 62)], [(0, 58), (.9, 62), (1.8, 65), (3.2, 70), (4.6, 69)], [(.3, 67), (1.1, 65), (1.7, 62), (3, 67), (4.9, 62)], [(0, 69), (.7, 70), (1.4, 69), (2, 73), (3.4, 74), (5.2, 69)], [(.2, 74), (1.6, 69), (2.5, 65), (3.5, 62)], [(.5, 62), (1.3, 65), (2.3, 70), (3.9, 69), (5.4, 65)], [(0, 64), (1, 67), (2, 72), (3.2, 69), (4.8, 64)]]
for b in range(15):
    for i, (t, m) in enumerate(S[b % 8]):
        if b > 0: put(oud(m, 3.0, .35 + .3 * rng.random()), b * bar + t + .02 * rng.standard_normal(), .15 * (.75 + .35 * rng.random()), -.22 + .1 * rng.random(), .55)
    if b > 0: put(oud(chords[b % 8][0] + 12, 4, .3), b * bar + .01, .16, -.1, .4)
    if b > 2: put(drum(), b * bar, .15, .1, .5); put(drum(.7), b * bar + 3.5, .08, .15, .5)
for b, ms in ((4, (69, 70, 69, 67)), (7, (72, 69, 67, 64)), (10, (70, 69, 65)), (13, (69, 65, 64, 62))): put(breath(ms, 1.55), b * bar + .6, .034, .35, 1.4)
L = int(SR * 3.4); ir = rng.standard_normal((2, L)) * np.exp(-np.arange(L) / SR * 1.9); ir = np.array([sosfilt(butter(1, 3600, fs=SR, output='sos'), q) for q in ir]); ir /= np.sqrt((ir ** 2).sum(1, keepdims=True))
out = np.array([mix[c] + .55 * fftconvolve(wet[c], ir[c])[:mix.shape[1]] for c in (0, 1)])[:, :N]; f = np.ones(N); f[:SR * 2] = np.linspace(0, 1, SR * 2); f[-SR * 7:] = np.linspace(1, 0, SR * 7) ** 1.5; out = out * f; out /= abs(out).max() / .82
p = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../public/sfx/sea-film.mp3'); subprocess.run(['ffmpeg', '-y', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '80k', p], input=out.T.astype('<f4').tobytes(), check=True); print(os.path.getsize(p) // 1024, 'KB')
