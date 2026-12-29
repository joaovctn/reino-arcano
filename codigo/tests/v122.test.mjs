// v122 — o mapa inteiro: poder de mago só para o mago, e nada do modo solo prometendo coisa no online.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
const src = f => readFileSync(new URL('../src/' + f, import.meta.url), 'utf8');
const body = (f, n) => { const s = src(f), i = s.indexOf(`export function ${n}(`); assert.ok(i >= 0, n); return s.slice(i, i + 260); };
test('todo poder antigo do mago passa pela mesma trava de classe', () => {
  for (const [f, names] of [['world/epic36.js', ['castShadowClones', 'castTsunami', 'castColossalThrow', 'castAvatar', 'castFishingLine', 'openEpic36Modal']], ['world/grand35.js', ['castDomainExpansion', 'castThousandBlades', 'castStarAsteroid', 'openSupremesModal']], ['world/epic37.js', ['openEpic37Modal']], ['magic/rewind33.js', ['triggerRewind']], ['magic/power.js', ['tryAwaken']], ['magic/golem.js', ['summonGolem']], ['magic/timestop.js', ['castTimeStop']]]) for (const n of names) assert.match(body(f, n), /if \(!oldPower\(\)\) return/, n);
  assert.match(body('magic/alts.js', 'castBlackHole'), /if \(!mageHands\(\)\) return/); assert.match(src('magic/spells.js'), /oldPower = \(\) => !online\.on && mageHands\(\)/);
});
test('santuário antigo só ensina o mago, e só no solo', () => { const s = src('world/ancient.js'); assert.match(s, /learned = id => oldPower\(\) &&/); assert.ok(s.indexOf('if (!mine)') < s.indexOf('.push(a.id)')); });
test('no online: baú, santuário, acampamento e guardião do solo ficam desligados', () => {
  assert.match(src('world/extras.js'), /if \(online\.on\) \{ c\.g\.visible = false; continue; \}/); assert.match(src('world/extras.js'), /if \(online\.on\) return; \/\/ a força prometida/); assert.match(src('world/camps.js'), /isFree = \(\) => S\.playing && !online\.on/); assert.match(src('world/regions.js'), /altarsOn = !online\.on/);
});
test('nenhum monstro ou ruína exige elemento de quem não é mago', () => { assert.match(src('enemies/variety.js'), /'harpy' && hitKind\.k !== 'bolt' && mageHands\(\)/); assert.match(src('enemies/enemies.js'), /e\.wardHits >= 3/); assert.match(src('magic/class_skills.js'), /exploreStrike\(reach\)/); });
