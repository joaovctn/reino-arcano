// Comandos de voz ligando sozinhos e banner gigante de microfone bloqueado: no
// print do João aparece "Microfone bloqueado: libere nas permissões do site" em
// letras enormes no meio do jogo. Causa: prepare() ligava a voz em TODA partida
// quando settings.voice estava salvo (bastava ter ativado uma vez), e o erro
// 'not-allowed' do reconhecimento mostrava o banner() central de 32px. Correção:
// a voz só liga quando o jogador ativa nas Configurações; com o microfone
// bloqueado ela desliga de vez (não tenta de novo) e avisa só com um toast
// discreto no canto. Roda no Node puro: node --test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
const voice = readFileSync(new URL('../src/magic/voice.js', import.meta.url), 'utf8');
const hud = readFileSync(new URL('../src/ui/hud.js', import.meta.url), 'utf8');

const prepareStart = main.indexOf('function prepare(');
const prepare = main.slice(prepareStart, main.indexOf('function withTutorial', prepareStart));

test('a voz não inicia sozinha no início da partida', () => {
  assert.ok(!prepare.includes('setVoice'), 'o prepare não pode ligar a voz sozinho');
  assert.ok(prepare.includes('startMusic()'), 'o prepare devia continuar tocando a música');
});

test('com o microfone bloqueado, não aparece o banner gigante no meio do jogo', () => {
  assert.ok(!voice.includes("banner('Microfone bloqueado"), 'o erro de microfone não pode usar o banner central');
  assert.ok(!voice.includes("banner("), 'voice.js não devia usar banner() para nada');
});

test('com o microfone bloqueado, a voz desliga de vez e avisa com um toast discreto', () => {
  assert.ok(voice.includes("toast('🎤 Microfone indisponível'"), 'o erro de microfone devia mostrar um toast discreto');
  assert.ok(voice.includes('settings.voice = false; saveSettings()'), 'a voz devia ser desligada e salva como desligada para não tentar de novo');
  assert.ok(voice.includes("'not-allowed'"), 'o erro not-allowed devia ser tratado');
  assert.ok(voice.includes("'audio-capture'"), 'sem microfone (audio-capture) também devia desligar em vez de tentar sem parar');
});

test('ativar a voz nas Configurações continua funcionando (só o auto-início foi removido)', () => {
  assert.ok(hud.includes("$('setvoice').onchange = e => { settings.voice = e.target.checked && setVoice(true); if (!e.target.checked) setVoice(false); saveSettings(); }"), 'o botão de voz nas Configurações devia continuar ligando/desligando a voz');
  assert.ok(voice.includes('export function setVoice(on)'), 'o setVoice devia continuar existindo');
});
