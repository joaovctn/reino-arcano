// Tema de alto contraste para a interface (item 26): só CSS — fundos mais escuros,
// contornos mais fortes. A lógica é só ligar/desligar a classe no body (applyAccess).
// Roda no Node: node --test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../src/style.css', import.meta.url), 'utf8');
// só o bloco do tema: do comentário até a próxima regra fora dele (#photobar, do item 22)
const hc = css.slice(css.indexOf('/* tema de alto contraste'), css.indexOf('#photobar{position:fixed'));

test('alto contraste: cobre HUD, barras, magias, botões, overlays e legenda', () => {
  assert.ok(hc.length > 500, 'o bloco de alto contraste devia ter várias regras');
  for (const sel of ['body.hicontrast #hud', 'body.hicontrast #bars .bar', 'body.hicontrast .sp', 'body.hicontrast button', 'body.hicontrast .overlay', 'body.hicontrast #caption', 'body.hicontrast #bossbar', 'body.hicontrast #compass', 'body.hicontrast #endstats div', 'body.hicontrast .perk', 'body.hicontrast #map']) {
    assert.ok(hc.includes(sel), `falta regra de alto contraste para ${sel}`);
  }
});

test('alto contraste: fundos escuros e contornos fortes de verdade', () => {
  assert.ok(hc.includes('#000'), 'falta fundo bem escuro (#000)');
  assert.ok(hc.includes('0 0 0 2px #fff'), 'falta contorno branco forte (2px)');
  assert.ok(hc.includes('text-shadow:0 2px 0 #000'), 'falta sombra de texto reforçada');
});

test('alto contraste: nenhuma regra fora do bloco body.hicontrast', () => {
  // o tema não pode vazar para o visual normal: tudo vive sob body.hicontrast
  for (const line of hc.split('\n')) {
    if (!line.trim() || line.startsWith('/*')) continue;
    assert.ok(line.trimStart().startsWith('body.hicontrast'), `regra fora do tema: ${line}`);
  }
});

test('fiação: interruptor em Configurações liga a classe no body', () => {
  const access = readFileSync(new URL('../src/ui/access.js', import.meta.url), 'utf8');
  assert.ok(access.includes("document.body.classList.toggle('hicontrast', !!settings.highContrast)"), 'applyAccess não liga o tema');
  const hud = readFileSync(new URL('../src/ui/hud.js', import.meta.url), 'utf8');
  assert.ok(hud.includes("['sethc', 'highContrast']"), 'Configurações sem o interruptor do tema');
  assert.ok(hud.includes("$('sethc').checked = !!settings.highContrast"), 'o interruptor não restaura o valor salvo');
  const html = readFileSync(new URL('../src/index.html', import.meta.url), 'utf8');
  assert.ok(html.includes('id="sethc"'), 'falta o checkbox do tema no HTML');
  assert.ok(html.includes('Alto contraste'), 'falta o rótulo do tema');
  const en2 = readFileSync(new URL('../src/ui/i18n_en2.js', import.meta.url), 'utf8');
  assert.ok(en2.includes("'Alto contraste': 'High contrast'"), 'falta a tradução do rótulo');
  assert.ok(en2.includes("'🖤 Alto contraste (fundos escuros, contornos fortes)': '🖤 High contrast (dark backgrounds, strong outlines)'"), 'falta a tradução da frase inteira do rótulo');
});
