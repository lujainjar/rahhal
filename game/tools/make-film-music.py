# The quiet music under the films of Aqaba, Jerash and Ajloun. Each place has its own sound and its own tune. Made with numbers only, nobody's recording.
#   python3 tools/make-film-music.py [aqaba] [jerash] [ajloun]      writes public/sfx/<place>-film.mp3 (needs numpy, scipy, ffmpeg)
# aqaba: a bright little harbour lyre, hand claps, small waves.  jerash: a low slow lyre, big drums, horns far away.  ajloun: a shepherd's flute over a reed drone, a hand drum in six.
import os, sys, re
HERE = os.path.dirname(os.path.abspath(__file__)); exec(open(os.path.join(HERE, 'make-sea-music.py')).read().split('# D minor')[0])   # the strings, the warm sound, the drum and the reed of the Dead Sea film
def start(seconds, seed):
    global T, N, rng, mix, wet; T = seconds; N = SR * T; rng = np.random.default_rng(seed); mix = np.zeros((2, N + SR * 9)); wet = np.zeros_like(mix)
def clap(): n = int(SR * .22); t = np.arange(n) / SR; return sosfilt(butter(2, [900, 2600], 'band', fs=SR, output='sos'), rng.standard_normal(n)) * sum(np.where(t > o, np.exp(-(t - o) * 60), 0) for o in (0, .011, .021))
def tar(d=.5, f=95): n = int(SR * d); t = np.arange(n) / SR; return np.sin(2 * np.pi * (f * t + 3 * (1 - np.exp(-t * 40)))) * np.exp(-t * 10) + .25 * sosfilt(butter(2, [300, 1800], 'band', fs=SR, output='sos'), rng.standard_normal(n)) * np.exp(-t * 32)
def wave(d=7): n = int(SR * d); t = np.arange(n) / SR; return sosfilt(butter(2, [250, 2400], 'band', fs=SR, output='sos'), rng.standard_normal(n)) * np.sin(np.pi * np.minimum(1, t / d)) ** 2.4
def horn(m, d): n = int(SR * d); t = np.arange(n) / SR; f = hz(m); x = sum(np.sin(2 * np.pi * f * k * t + .3 * k) / k ** 1.35 * np.minimum(1, t / (.25 + .09 * k)) for k in range(1, 9)); return x / 3 * np.minimum(1, (d - t) / (d * .4))
def finish(name, size=1.9):
    L = int(SR * 3.6); ir = rng.standard_normal((2, L)) * np.exp(-np.arange(L) / SR * size); ir = np.array([sosfilt(butter(1, 3800, fs=SR, output='sos'), q) for q in ir]); ir /= np.sqrt((ir ** 2).sum(1, keepdims=True))
    out = np.array([mix[c] + .55 * fftconvolve(wet[c], ir[c])[:mix.shape[1]] for c in (0, 1)])[:, :N]; f = np.ones(N); f[:SR * 2] = np.linspace(0, 1, SR * 2); f[-SR * 7:] = np.linspace(1, 0, SR * 7) ** 1.5; out = out * f; out /= abs(out).max() / .82
    p = os.path.join(HERE, f'../public/sfx/{name}-film.mp3'); subprocess.run(['ffmpeg', '-y', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '80k', p], input=out.T.astype('<f4').tobytes(), check=True); print(name, os.path.getsize(p) // 1024, 'KB')
def aqaba():
    start(112, 21); bar = 4.6; e = bar / 8; C = [(43, 55, 59, 62), (48, 55, 60, 64), (45, 57, 60, 64), (50, 54, 57, 62)]
    R = [[67, 71, 74, 71, 76, 74, 71, 69], [72, 76, 79, 76, 74, 72, 71, 67], [69, 72, 76, 79, 76, 72, 71, 69], [66, 69, 74, 78, 76, 74, 69, 66]]; M = [[(0, 79), (3, 78), (4, 76), (6, 74)], [(1, 76), (3, 79), (5, 76)], [(0, 81), (2, 79), (4, 76), (7, 74)], [(1, 74), (4, 78), (6, 81)]]
    for b in range(23):
        c = C[b % 4]; put(pad(c, bar * 1.5), b * bar, .055, 0, .7); put(oud(c[0] + 12, 3, .3), b * bar, .16, -.1, .3)
        if b > 1: [put(oud(m, 1.5, .85), (b + i / 8) * bar + .008 * rng.standard_normal(), .075 * (1.2 if i % 4 == 0 else .8), -.3 + .6 * (i % 2), .4) for i, m in enumerate(R[b % 4]) if not (b % 4 == 3 and i == 7)]
        if b > 3 and b % 8 > 1: [put(oud(m, 2.2, .7), (b + i / 8) * bar, .12, .18, .6) for i, m in M[b % 4]]
        if 5 < b < 21: [put(clap(), (b + i / 8) * bar, .035, .4, .5) for i in (2, 5, 6)]; [put(tar(), (b + i / 8) * bar, .1, -.05, .3) for i in (0, 3, 4)]
    for i in range(16): put(wave(), i * 7 + 1, .05, .5 * (-1) ** i, .2)
    finish('aqaba', 2.3)
def jerash():
    start(124, 34); bar = 6.2; C = [(40, 47, 52, 55), (41, 48, 53, 57), (38, 45, 50, 57), (40, 47, 52, 59)]; M = [[(0, 64), (1.5, 65), (2.3, 67), (3.6, 65), (4.6, 64)], [(0, 69), (1.6, 67), (3, 65), (4.5, 60)], [(.3, 62), (1.5, 65), (2.6, 69), (4.2, 67)], [(0, 71), (1.2, 69), (2.3, 67), (3.3, 65), (4.3, 64)]]
    for b in range(19):
        c = C[b % 4]; put(pad(c, bar * 1.6), b * bar, .1 if b else .07, 0, .8); [put(oud(m, 3.6, .25), b * bar + i * .17, .1, -.3 + .2 * i, .6) for i, m in enumerate(c)]
        if b > 0: [put(oud(m, 3.2, .5), b * bar + t, .14, .15, .6) for t, m in M[b % 4]]
        if b > 3: put(drum(1.6), b * bar, .24, 0, .9); put(drum(1.2), b * bar + bar * .5, .13, -.2, .9); put(drum(.9), b * bar + bar * .75, .1, .2, .9)
        if b in (5, 6, 9, 10, 13, 14): put(horn(c[2], bar * .9), b * bar, .035, -.5, 1.6); put(horn(c[3], bar * .9), b * bar + .1, .03, .5, 1.6)
    finish('jerash', 1.5)
def ajloun():
    start(118, 55); bar = 5.4; e = bar / 6; C = [(43, 50, 55, 58), (41, 48, 53, 57), (39, 46, 55, 58), (43, 50, 55, 62)]; F = [(74, 77, 79, 77), (79, 82, 81, 79), (77, 74, 72, 74), (74, 72, 70, 67)]
    for b in range(21):
        c = C[b % 4]; put(pad(c, bar * 1.5), b * bar, .075, 0, .7); [put(oud(m, 2.4, .35), b * bar + i * e, .1, -.3 + .12 * i, .5) for i, m in enumerate((c[0] + 12, c[2], c[3], c[2] + 12, c[3], c[2]))]
        if b > 4: [put(tar(.45, 120 if i else 85), b * bar + i * e, .1 if i == 0 else .05, .1, .35) for i in (0, 2, 3, 5)]
        if b % 5 < 3 and b > 0: put(breath(F[b % 4], bar / 4.2), b * bar + .05, .075, .2, 1.3)
    for m in (43, 50): x = breath((m + 12,) * 10, 11.4); put(x, 1, .012, -.3, .6)
    finish('ajloun', 1.9)
if __name__ == '__main__': [globals()[n]() for n in (sys.argv[1:] or ('aqaba', 'jerash', 'ajloun'))]
