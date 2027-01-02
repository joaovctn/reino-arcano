// v175: fôlego (descanso) — a conta do trecho da barra de XP, o espelho das constantes do servidor e a fiação (sem tela e sem botão).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { REST_CAP_K, REST_FULL, REST_MIN, restLabel, restLine, restSpan } from '../src/online/rest_calc.js';

const rd = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');

test('v175: trecho descansado vai do XP atual até onde o dobro alcança, sem passar da barra', () => {
  assert.equal(restSpan(100, 1000, 0), null); assert.equal(restSpan(100, 1000, -5), null); assert.equal(restSpan(100, 1000, undefined), null); assert.equal(restSpan(100, 0, 50), null); assert.equal(restSpan(100, 1000, NaN), null);
  assert.deepEqual(restSpan(100, 1000, 200), { from: .1, to: .5 }); /* 200 de bônus = 400 de caminho */
  assert.deepEqual(restSpan(800, 1000, 5000), { from: .8, to: 1 }); assert.deepEqual(restSpan(0, 1000, 1), { from: 0, to: .002 });
  const full = restSpan(1000, 1000, 50); assert.ok(full.to === 1 && full.from < 1 && full.from >= .9); /* barra cheia: ainda aparece um fio */
  for (const [x, n, r] of [[5, 60, 180], [99999, 100, 7], [-3, 100, 7]]) { const s = restSpan(x, n, r); assert.ok(s.from >= 0 && s.to <= 1 && s.to > s.from); }
});

test('v175: constantes espelham o servidor (Zone.Rest.cs)', () => {
  const cs = rd('api/src/ReinoArcano.Api/World/Zone.Rest.cs');
  assert.equal(REST_CAP_K, +cs.match(/RestCapK = ([\d.]+)/)[1]); assert.equal(REST_MIN, eval(cs.match(/RestMin = ([\d *]+),/)[1])); assert.equal(REST_FULL, eval(cs.match(/RestFull = ([\d *]+);/)[1]));
  assert.match(cs, /p\.Say\("rest", c\.Rest\)/); assert.match(rd('api/src/ReinoArcano.Api/World/Zone.cs'), /need = Data\.XpNeed\(c\.Level\), rest = c\.Rest,/);
});

test('v175: sem tela e sem botão — só o trecho na barra, o rótulo, uma linha no registro e uma no guia', () => {
  const html = rd('src/index.html'), css = rd('src/style.css'), hud = rd('src/ui/hud.js'), world = rd('src/online/world.js'), guide = rd('src/online/guide.js');
  assert.match(html, /<i id="xpstripfill"><\/i><i id="xpstriprest"><\/i>/); assert.match(html, /<i id="xp"><\/i><i id="xprest"><\/i>/); assert.ok(!/<button[^>]*(rest|folego|descans)/i.test(html));
  assert.match(hud, /restSpan\(xpNow, xneed, om\.rest\)/); assert.match(hud, /tr\(restLabel\)/); assert.match(css, /#xpstrip #xpstriprest,#xpbar #xprest\{display:none;position:absolute/); assert.match(css, /content:attr\(data-rest\) " · "/);
  assert.match(world, /k === 'rest'\) feed\(`💤 \$\{tr\(restLine\)\}`\)/); assert.equal(restLabel, 'descansado'); assert.equal(restLine, 'Você descansou: XP em dobro por um tempo.'); assert.match(guide, /deixa o herói descansado/);
  /* o cliente não tem como pedir fôlego: nenhum envio de ação com esse nome */
  for (const f of [hud, world, rd('src/online/rest_calc.js')]) assert.ok(!/act\(\s*['"`](rest|folego|descanso)/i.test(f));
});
