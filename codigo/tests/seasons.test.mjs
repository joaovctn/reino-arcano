// Eventos sazonais por data (item 30): a estação vem do calendário real (hemisfério
// sul); cada estação abre com uma semana de festa — vila decorada, evento da estação
// garantido e cor de corte cosmética para quem vencer o evento na semana.
// Roda no Node: node --test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SEASONS, seasonOf, seasonState } from '../src/world/seasons.js';

const D = (y, m, d) => new Date(y, m - 1, d);
const src = f => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');

test('as 4 estações cobrem o ano (hemisfério sul) e cada uma tem evento e cor', () => {
  assert.deepEqual(Object.keys(SEASONS), ['summer', 'autumn', 'winter', 'spring']);
  for (const [id, s] of Object.entries(SEASONS)) {
    assert.ok(s.name && s.festival && s.icon && s.cutLabel && s.color, `estação ${id} incompleta`);
    assert.ok(['starfall', 'golden', 'eclipse', 'caravan'].includes(s.event), `evento inválido na ${id}`);
  }
  assert.equal(SEASONS.summer.event, 'starfall');
  assert.equal(SEASONS.autumn.event, 'golden');
  assert.equal(SEASONS.winter.event, 'eclipse');
  assert.equal(SEASONS.spring.event, 'caravan');
});

test('seasonOf acerta os limites (solstícios e equinócios)', () => {
  assert.equal(seasonOf(D(2026, 12, 20)), 'spring');
  assert.equal(seasonOf(D(2026, 12, 21)), 'summer');
  assert.equal(seasonOf(D(2027, 1, 15)), 'summer');
  assert.equal(seasonOf(D(2027, 3, 20)), 'summer');
  assert.equal(seasonOf(D(2027, 3, 21)), 'autumn');
  assert.equal(seasonOf(D(2027, 6, 20)), 'autumn');
  assert.equal(seasonOf(D(2027, 6, 21)), 'winter');
  assert.equal(seasonOf(D(2027, 9, 22)), 'winter');
  assert.equal(seasonOf(D(2027, 9, 23)), 'spring');
  assert.equal(seasonOf(D(2027, 12, 20)), 'spring');
});

test('a semana da festa são os 7 primeiros dias da estação', () => {
  const st = seasonState(D(2026, 12, 21));
  assert.equal(st.id, 'summer'); assert.equal(st.festival, true); assert.equal(st.day, 1); assert.equal(st.daysLeft, 7);
  assert.equal(seasonState(D(2026, 12, 27)).festival, true); // 7º dia
  assert.equal(seasonState(D(2026, 12, 27)).daysLeft, 1);
  assert.equal(seasonState(D(2026, 12, 28)).festival, false); // 8º dia: festa acabou
  assert.equal(seasonState(D(2027, 1, 10)).festival, false); // verão, mas fora da festa
  assert.equal(seasonState(D(2027, 3, 21)).festival, true); // outono começa com festa
  assert.equal(seasonState(D(2027, 6, 21)).festival, true);
  assert.equal(seasonState(D(2027, 9, 23)).festival, true);
  assert.equal(seasonState(D(2027, 9, 29)).festival, true);
  assert.equal(seasonState(D(2027, 9, 30)).festival, false);
});

test('a festa garante o evento da estação, a vila decora e a vitória dá a cor', () => {
  const events = src('world/events.js'), deco = src('world/seasondeco.js'), cos = src('meta/cosmetics.js');
  assert.ok(events.includes("start(st.festival ? st.event : ids[Math.floor(Math.random() * ids.length)]);"), 'a festa não garante o evento da estação');
  assert.ok(events.includes('updateSeasonDeco(); // a vila decora na semana da festa'), 'a decoração não é atualizada');
  assert.ok(events.includes("if (st.festival && st.event === ev.cur)"), 'a vitória não confere o evento da estação');
  assert.ok(events.includes("meta.seasons[st.id] = true; saveMeta(); banner(`🎉 ${st.festival}: nova cor de corte desbloqueada — ${st.cutLabel}!`, 4);"), 'a vitória não desbloqueia a cor da estação');
  assert.ok(events.includes("toast(`${st.icon} ${st.festival}`, 'Semana da festa na vila: o evento da estação é garantido — vença e ganhe a cor de corte!');"), 'a festa não é anunciada');
  assert.ok(deco.includes("if (deco?.season === st.id) return; // já decorado para esta estação"), 'a decoração não evita remontar todo quadro');
  assert.ok(deco.includes('const a = i / 8 * Math.PI * 2, x = Math.cos(a) * 26, z = Math.sin(a) * 26;'), 'faltam os 8 mastros em volta da praça');
  for (const [id, cut] of [['summer', 'sol'], ['autumn', 'colheita'], ['winter', 'geada'], ['spring', 'flor']]) {
    assert.ok(cos.includes(`{ id: '${cut}',`), `falta a cor de corte ${cut}`);
    assert.ok(cos.includes(`need: () => !!meta.seasons?.${id},`), `a cor ${cut} não exige a estação ${id}`);
  }
});

test('nomes das estações, festas e cores têm tradução para o inglês', () => {
  const en2 = src('ui/i18n_en2.js');
  for (const [pt, entxt] of [
    ['Verão', 'Summer'], ['Outono', 'Autumn'], ['Inverno', 'Winter'], ['Primavera', 'Spring'],
    ['Festival do Sol', 'Sun Festival'], ['Festa da Colheita', 'Harvest Festival'],
    ['Festival da Geada', 'Frost Festival'], ['Florescimento', 'Bloom Festival'],
    ['Sol do verão', 'Summer sun'], ['Colheita', 'Harvest'], ['Geada', 'Frost'], ['Flor da primavera', 'Spring flower']
  ]) assert.ok(en2.includes(`'${pt}': '${entxt}'`), `falta a tradução de ${pt}`);
});

test('o dia da estação não erra com horário de verão (M27)', () => {
  // verão 2025/26: 21/dez é o dia 1; 9/mar é o dia 79 (10 dias de dez + 31 de jan + 28 de fev + 9 de mar + 1).
  // Com Math.floor sobre milissegundos locais, onde há horário de verão o dia da virada tem
  // 23 h e a conta dava 78 — a festa acabaria um dia antes. A conta por dias do calendário não depende do fuso.
  assert.equal(seasonState(D(2026, 3, 9)).day, 79);
  assert.equal(seasonState(D(2026, 3, 9)).id, 'summer');
  assert.equal(seasonState(D(2026, 12, 27)).day, 7);
  assert.equal(seasonState(D(2026, 12, 27)).daysLeft, 1);
  assert.equal(seasonState(D(2026, 12, 28)).day, 8);
  assert.equal(seasonState(D(2026, 12, 28)).festival, false);
  assert.equal(seasonState(D(2027, 3, 20)).day, 90);
  assert.equal(seasonState(D(2027, 3, 21)).id, 'autumn');
  assert.equal(seasonState(D(2027, 3, 21)).day, 1);
});
