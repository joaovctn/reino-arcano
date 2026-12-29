"""Corta os sons gravados e monta um arquivo só (assets/sfx/pack-<hash>.mp3) + a tabela src/core/sfx_table.js.
Uso: python3 tools/sons/montar.py <pasta com os .wav originais>. Os originais não vão para o repositório.
A IA costuma gerar um resto de som, silêncio e só então o som pedido: "início" em cortes.json é onde ele começa de verdade."""
import sys, json, glob, subprocess, hashlib, os
import numpy as np
SR = 44100; src = sys.argv[1]; here = os.path.dirname(os.path.abspath(__file__)); root = os.path.join(here, '..', '..')
def read(f): return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, np.float32).astype(np.float64)
def loud(a): # volume percebido: a janela de 100 ms mais forte, com o peso de frequência do ouvido (curva A)
    n = SR // 10; a = np.pad(a, (0, max(0, n - len(a)))); fr = np.fft.rfftfreq(n, 1 / SR); f2 = fr ** 2
    w = (12194 ** 2 * f2 ** 2) / ((f2 + 20.6 ** 2) * np.sqrt((f2 + 107.7 ** 2) * (f2 + 737.9 ** 2)) * (f2 + 12194 ** 2) + 1e-9) * 1.2589
    return max(np.sqrt(2 * (np.abs(np.fft.rfft(a[i:i + n]) * w) ** 2).sum()) / n for i in range(0, len(a) - n + 1, n // 4))
cuts = json.load(open(os.path.join(here, 'cortes.json'))); out = [np.zeros(int(SR * .1)), np.array([1., -1.] * 4), np.zeros(int(SR * .1))]; table = {}; pos = sum(map(len, out)) # 1º: um estalo de marcação, para o jogo achar o início exato (o MP3 atrasa alguns ms)
for name, files in cuts.items():
    table[name] = []
    for key, start in files:
        f = glob.glob(os.path.join(src, f'*{key}*.wav')); assert len(f) == 1, (key, f); a = read(f[0]); i = int(start * SR); floor = a[max(0, i - int(.08 * SR)):i]; a = a[i:].copy(); a -= a.mean()
        fi = int(.003 * SR); a[:fi] *= np.linspace(0, 1, fi); fo = min(int(.3 * SR), int(len(a) * .4)); a[-fo:] *= np.linspace(1, 0, fo) ** 1.6
        snr = 20 * np.log10(np.abs(a).max() / (np.abs(floor).max() + 1e-5)) if len(floor) else 99
        L = loud(a); a *= .065 / L; pk = np.abs(a).max(); a = np.tanh(a / .92) * .92 if pk > .92 else a # mesmo volume percebido para todos; pico alto é amaciado, não cortado
        table[name].append([round((pos - int(SR * .1)) / SR, 4), round(len(a) / SR, 3)]); out += [a, np.zeros(int(SR * .06))]; pos += len(a) + int(SR * .06)
        print(f'{name:16}{len(a) / SR:.2f}s ganho {20 * np.log10(.065 / L):5.1f} dB pico {pk:.2f} ruido -{snr:.0f} dB volume final {loud(a):.3f}')
raw = np.concatenate(out).astype(np.float32).tobytes(); d = os.path.join(root, 'public', 'assets', 'sfx'); os.makedirs(d, exist_ok=True); h = hashlib.md5(raw).hexdigest()[:8]
for o in glob.glob(d + '/pack-*.mp3') + glob.glob(os.path.join(root, '..', 'assets', 'sfx', 'pack-*.mp3')) + glob.glob(os.path.join(root, 'dist', 'assets', 'sfx', 'pack-*.mp3')): os.remove(o)
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '112k', '-write_xing', '1', f'{d}/pack-{h}.mp3'], input=raw, check=True)
body = ',\n'.join(f'  {k}: {json.dumps(v)}' for k, v in table.items())
open(os.path.join(root, 'src', 'core', 'sfx_table.js'), 'w').write(f"// GERADO por tools/sons/montar.py — não edite à mão. nome: [[início, duração] em segundos, uma linha por versão], contados a partir do estalo de marcação\nexport const PACK_FILE = 'assets/sfx/pack-{h}.mp3';\nexport const PACK = {{\n{body}\n}};\n")
print('pacote', os.path.getsize(f'{d}/pack-{h}.mp3') // 1024, 'KB', round(pos / SR, 1), 's')
