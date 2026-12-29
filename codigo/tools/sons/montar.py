"""Corta os sons gravados e monta um arquivo por grupo (assets/sfx/pack-<grupo>-<hash>.mp3) + a tabela src/core/sfx_table.js.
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
groups = json.load(open(os.path.join(here, 'cortes.json'))); files = {}; table = {}; d = os.path.join(root, 'public', 'assets', 'sfx'); os.makedirs(d, exist_ok=True)
for q in (d, os.path.join(root, '..', 'assets', 'sfx'), os.path.join(root, 'dist', 'assets', 'sfx')):
    for o in glob.glob(q + '/pack-*.mp3'): os.remove(o)
for group, cuts in groups.items(): # cortes.json: grupo → som → [pedaço do nome do arquivo, início, duração (opcional), entrada suave (opcional), emenda do laço em segundos (opcional: som contínuo, o fim se funde com o começo)]
    out = [np.zeros(int(SR * .1)), np.array([1., -1.] * 4), np.zeros(int(SR * .1))]; pos = sum(map(len, out)) # 1º: um estalo de marcação, para o jogo achar o início exato (o MP3 atrasa alguns ms)
    for name, items in cuts.items():
        table[name] = (group, [])
        for key, start, *more in items:
            f = glob.glob(os.path.join(src, f'*{key}*.wav')) or glob.glob(os.path.join(src, f'*{key}wav')); assert len(f) == 1, (key, f); a = read(f[0]); i = int(start * SR); a = a[i:i + int(more[0] * SR)] if more else a[i:]; a = a - a.mean()
            fi = int((more[1] if len(more) > 1 else .003) * SR); a[:fi] *= np.linspace(0, 1, fi); lp = int(more[2] * SR) if len(more) > 2 else 0; fo = min(int(.4 * SR), int(len(a) * .4))
            if lp: t = np.linspace(0, np.pi / 2, lp); a[:lp] = a[:lp] * np.sin(t) + a[-lp:] * np.cos(t); a = a[:-lp]
            else: a[-fo:] *= np.linspace(1, 0, fo) ** 1.6
            a *= .065 / loud(a); pk = np.abs(a).max(); a = np.tanh(a / .92) * .92 if pk > .92 else a # mesmo volume percebido para todos; pico alto é amaciado, não cortado
            table[name][1].append([round((pos - int(SR * .1)) / SR, 4), round(len(a) / SR, 3)]); g = int(SR * .06); out += [a, a[:g] if lp else np.zeros(g)]; pos += len(a) + g; print(f'{group:10}{name:18}{len(a) / SR:.2f}s pico {pk:.2f} volume {loud(a):.3f}')
    raw = np.concatenate(out).astype(np.float32).tobytes(); files[group] = f'assets/sfx/pack-{group}-{hashlib.md5(raw).hexdigest()[:8]}.mp3'
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '112k', '-write_xing', '1', os.path.join(root, 'public', files[group])], input=raw, check=True); print('pacote', group, os.path.getsize(os.path.join(root, 'public', files[group])) // 1024, 'KB', round(pos / SR, 1), 's')
body = ',\n'.join(f"  {k}: ['{g}', {json.dumps(v)}]" for k, (g, v) in table.items())
open(os.path.join(root, 'src', 'core', 'sfx_table.js'), 'w').write(f"// GERADO por tools/sons/montar.py — não edite à mão. nome: [pacote, [[início, duração] em segundos, uma linha por versão]], contados a partir do estalo de marcação\nexport const PACK_FILES = {json.dumps(files)};\nexport const PACK = {{\n{body}\n}};\n")
