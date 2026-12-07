// Fim de evento no modo livre (src/world/events.js): ao acabar, o texto do
// objetivo, o marcador ★ e a barra (chefe/caravana) somem da tela (Q-201).
// O módulo importa o jogo inteiro (three, hud...), então o teste carrega o
// fonte com os imports trocados por dublês e roda o end() de verdade via
// updateEvents/stopEvent — é comportamento, não inspeção de texto.
// Roda no Node puro, sem navegador: node --test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const raw = readFileSync(new URL('../src/world/events.js', import.meta.url), 'utf8');

// Carrega events.js com dublês no lugar dos imports do jogo. Devolve o módulo
// (ev, updateEvents, stopEvent) e o objeto mission que o módulo vê.
function loadEvents() {
  const stubs = `
    class __Dummy { constructor(...a) { Object.assign(this, ...a); } }
    const THREE = { Mesh: __Dummy, MeshBasicMaterial: __Dummy, Color: __Dummy, OctahedronGeometry: __Dummy, CylinderGeometry: __Dummy, TorusGeometry: __Dummy };
    const rand = (a, b) => a, rv = () => 0;
    const __banners = []; const banner = (...a) => { __banners.push(a); }; const popNumber = () => {};
    const sound = { perk() {}, roar() {} };
    const stat = () => {};
    const enemies = [], objective = { target: null }, spawnEnemy = () => null;
    const S = { dayCycle: true, firstRun: false, playing: true, mode: 'free', dungeon: false, tutorial: false };
    const player = { x: 0, z: 0 };
    const day = { t: .3 };
    const scene = { add() {}, remove() {} };
    const earn = () => 0, meta = {}, saveMeta = () => {};
    const seasonState = () => ({ festival: false }); const updateSeasonDeco = () => {};
    const mission = { cur: null, text: '', marker: null, bar: null, result: null };
    const V = (x, y, z) => ({ x, y, z });
    const distXZ = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
    const heightAt = () => 0;
    const launchMeteorAt = () => {};
    const glow = { add() {} };
    const flashLight = () => {};
    const beam = () => {}, shockRing = () => {};
    const battle = { boss: null };
    class Kit { add() {} build() { return { position: { set() {} }, rotation: {}, traverse() {} }; } }
    const M = {}, boxGeo = () => ({});
    const ROAD_SEGS = [[[0, 0], [10, 0]]];
    const toast = () => {};
    const coop = { on: false }, peers = {};
    const connectedPeers = () => [];
    const WORLD_BOSS_TIMEOUT_S = 300, bossSpawnPoint = (x, z) => ({ x: x + 60, z }), bossStats = (hp, dmg) => ({ hp, dmg });
    const worldBossSpec = () => ({ name: '👑 Colosso do Mundo', crystals: 25, xp: 150 });
    const addXp = () => {};
  `;
  const begin = raw.indexOf('// @imports-begin'), end = raw.indexOf('// @imports-end');
  assert.ok(begin >= 0 && end > begin, 'bloco de imports não encontrado');
  const body = raw.slice(0, begin) + stubs + raw.slice(end + '// @imports-end'.length);
  const code = body.replace(/^export /gm, '') + '\n;return { ev, stopEvent, updateEvents, startEvent, EVENTS, mission, __banners };';
  return new Function(code)();
}

const boss = alive => ({ alive, hp: alive ? 200 : 0, maxHp: 224, pos: { x: 60, z: 0 }, g: {} });
const spec = { name: '👑 Colosso do Mundo', crystals: 25, xp: 150 };
const fight = m => { m.mission.text = '👑 Colosso do Mundo: 200 de vida'; m.mission.marker = { x: 60, z: 0 }; m.mission.bar = { label: '👑 Colosso do Mundo', frac: .9 }; };

test('chefe some no tempo: texto, marcador e barra somem da tela', () => {
  const m = loadEvents();
  fight(m); m.ev.cur = 'worldboss'; m.ev.boss = boss(true); m.ev.spec = spec; m.ev.t = 301; m.ev.mobs = [m.ev.boss];
  m.updateEvents(.1);
  assert.equal(m.ev.cur, null);
  assert.equal(m.mission.text, '');
  assert.equal(m.mission.marker, null);
  assert.equal(m.mission.bar, null);
  assert.equal(m.ev.boss, null);
});

test('chefe morto: texto, marcador e barra somem da tela', () => {
  const m = loadEvents();
  fight(m); m.ev.cur = 'worldboss'; m.ev.boss = boss(false); m.ev.spec = spec; m.ev.t = 5; m.ev.mobs = [m.ev.boss];
  m.updateEvents(.1);
  assert.equal(m.ev.cur, null);
  assert.equal(m.mission.text, '');
  assert.equal(m.mission.marker, null);
  assert.equal(m.mission.bar, null);
});

test('stopEvent (fim sem vitória) também limpa texto, marcador e barra', () => {
  const m = loadEvents();
  m.mission.text = '⚔️ Invasão: 3 inimigos na vila'; m.mission.marker = { x: 1, z: 2 }; m.mission.bar = { label: 'Caravana', frac: .5 };
  m.ev.cur = 'invasion'; m.ev.mobs = [];
  m.stopEvent();
  assert.equal(m.ev.cur, null);
  assert.equal(m.mission.text, '');
  assert.equal(m.mission.marker, null);
  assert.equal(m.mission.bar, null);
});

test('os resets não estão dentro de comentário (o defeito do Q-201)', () => {
  const line = raw.split('\n').find(l => l.includes("mission.text = ''; mission.marker = null; mission.bar = null;"));
  assert.ok(line, 'a linha dos resets não existe em end()');
  assert.ok(line.indexOf('//') === -1 || line.indexOf('mission.text') < line.indexOf('//'), 'os resets ainda estão depois de //');
});
