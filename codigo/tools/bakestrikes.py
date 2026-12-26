# Converte golpes CC0 (KayKit Adventurers, de Kay Lousberg) para os canais do fx/armrig.js.
# uso: python3 tools/bakestrikes.py Knight.glb src/fx/strikes_data.js
# Nada do personagem original entra no jogo: só os números do movimento, em medidas de braço e de perna.
import struct, json, sys, base64, math
import numpy as np
b = open(sys.argv[1], 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; J = json.loads(b[20:20 + n]); BIN = b[28 + n:]
def acc(i):
    a = J['accessors'][i]; v = J['bufferViews'][a['bufferView']]; c = {'SCALAR': 1, 'VEC3': 3, 'VEC4': 4}[a['type']]
    return np.frombuffer(BIN, '<f4', a['count'] * c, v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, c)
N = J['nodes']; ID = {x['name']: i for i, x in enumerate(N)}; PAR = {c: i for i, x in enumerate(N) for c in x.get('children', [])}
def qm(a, b): x, y, z, w = a; X, Y, Z, W = b; return np.array([w*X+x*W+y*Z-z*Y, w*Y-x*Z+y*W+z*X, w*Z+x*Y-y*X+z*W, w*W-x*X-y*Y-z*Z])
inv = lambda q: np.array([-q[0], -q[1], -q[2], q[3]])
def rot(q, v): r = qm(qm(q, np.array([*v, 0.])), inv(q)); return r[:3]
def world(loc):
    out = {}
    def f(i):
        if i in out: return out[i]
        t, q = loc.get(i, (np.array(N[i].get('translation', [0, 0, 0]), float), np.array(N[i].get('rotation', [0, 0, 0, 1]), float)))
        if i in PAR: P, Q = f(PAR[i]); t, q = P + rot(Q, t), qm(Q, q)
        out[i] = (t, q); return out[i]
    for i in range(len(N)): f(i)
    return out
rest = world({}); unit = lambda v: v / (np.linalg.norm(v) or 1)
d = lambda a, b: np.linalg.norm(rest[ID[a]][0] - rest[ID[b]][0])
ARM = d('upperarm.r', 'lowerarm.r') + d('lowerarm.r', 'wrist.r'); LEG = d('upperleg.r', 'lowerleg.r') + d('lowerleg.r', 'foot.r')
CLIPS = dict(diagonal='1H_Melee_Attack_Slice_Diagonal', horizontal='1H_Melee_Attack_Slice_Horizontal', chop='1H_Melee_Attack_Chop', stab='1H_Melee_Attack_Stab', chop2='2H_Melee_Attack_Chop', slice2='2H_Melee_Attack_Slice', stab2='2H_Melee_Attack_Stab',
  dchop='Dualwield_Melee_Attack_Chop', dslice='Dualwield_Melee_Attack_Slice', dstab='Dualwield_Melee_Attack_Stab', block='Block', bash='Block_Attack', shoot='Spellcast_Shoot', raising='Spellcast_Raise', long='Spellcast_Long', throw='Throw', hit='Hit_A', hit2='Hit_B', die='Death_A', jump='Jump_Idle', leap='Jump_Start')
F = 30; out = {}
for key, name in CLIPS.items():
    A = next(a for a in J['animations'] if a['name'] == name); tr = {}
    for c in A['channels']:
        s = A['samplers'][c['sampler']]; tr.setdefault(c['target']['node'], {})[c['target']['path']] = (acc(s['input'])[:, 0], acc(s['output']))
    dur = max(t[-1] for x in tr.values() for t, _ in x.values()); cnt = int(round(dur * F)) + 1; rows = []
    for k in range(cnt):
        T = min(dur, k / F); loc = {}
        for i, x in tr.items():
            t = np.array(N[i].get('translation', [0, 0, 0]), float); q = np.array(N[i].get('rotation', [0, 0, 0, 1]), float)
            for p, (ts, v) in x.items():
                j = max(0, min(len(ts) - 2, np.searchsorted(ts, T) - 1)); u = 0 if len(ts) < 2 else min(1, max(0, (T - ts[j]) / max(1e-6, ts[j + 1] - ts[j]))); a, z = v[j], v[min(j + 1, len(v) - 1)]
                if p == 'rotation': z = -z if np.dot(a, z) < 0 else z; q = unit(a * (1 - u) + z * u)
                elif p == 'translation': t = a * (1 - u) + z * u
            loc[i] = (t, q)
        W = world(loc); P = lambda nm: W[ID[nm]][0]; Q = lambda nm: W[ID[nm]][1]; row = []
        for s in 'rl':
            S = P('upperarm.' + s); row += list((P('wrist.' + s) - S) / ARM); row += list((P('lowerarm.' + s) - S) / ARM); row += list(rot(Q('handslot.' + s), [0, 1, 0]))
        H = Q('hips'); sp, ch, hd = Q('spine'), Q('chest'), Q('head')
        row += list(H) + list(qm(inv(H), sp)) + list(qm(inv(sp), ch)) + list(qm(inv(ch), hd)); row += list((P('hips') - rest[ID['hips']][0]) / LEG)
        for s in 'rl': row += list((P('foot.' + s) - rest[ID['foot.' + s]][0]) / LEG); row += list(unit(P('lowerleg.' + s) - (P('upperleg.' + s) + P('foot.' + s)) / 2)); row += list(qm(Q('foot.' + s), inv(rest[ID['foot.' + s]][1])))
        rows.append(row)
    M = np.array(rows)
    for c in (18, 22, 26, 30, 43, 53):   # quatérnios sem troca de sinal
        for k in range(len(M)):
            if (k == 0 and M[k, c + 3] < 0) or (k and np.dot(M[k, c:c+4], M[k-1, c:c+4]) < 0): M[k, c:c+4] *= -1
    out[key] = M
    g = M[:, 6:9] * 1.6 + M[:, 0:3]; g2 = M[:, 15:18] * 1.6 + M[:, 9:12]; sv = np.linalg.norm(np.diff(g, axis=0), axis=1); sl = np.linalg.norm(np.diff(g2, axis=0), axis=1)
    print(key, cnt, 'D', ' '.join('%.1f' % x for x in sv * 3), '| E', ' '.join('%.1f' % x for x in sl * 3), file=sys.stderr)
with open(sys.argv[2], 'w') as f:
    f.write('// Gerado por tools/bakestrikes.py a partir do KayKit Adventurers (Kay Lousberg, licença CC0). Não edite à mão.\n// 57 números por quadro, 30 quadros por segundo, inteiros de 16 bits (valor × 8000).\nexport const STRIKE_N = 57, RAW = {\n')
    f.write(',\n'.join("  %s: '%s'" % (k, base64.b64encode((np.clip(np.round(M * 8000), -32767, 32767)).astype('<i2').tobytes()).decode()) for k, M in out.items())); f.write('\n};\n')
