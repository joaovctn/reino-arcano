// Tradução para o inglês completa (item 5): lista textos da interface sem tradução.
// Roda no Node puro, sem navegador: node --test
// Como funciona: lê os dicionários (EN de ui/i18n.js + EN2 de ui/i18n_en2.js) e as regras
// (RULES + modelos com ${...} gerados do EN2), replica o translate() do jogo e verifica
// cada texto em português que aparece no código (literais de string) e no index.html.
// Um texto só passa se o translate() do jogo conseguir traduzi-lo em tela.
// - Literais com HTML são checados por nó de texto (o observador traduz nó a nó —
//   <b> quebra a frase, então cada pedaço precisa da sua própria entrada).
// - Modelos ${...} são amostrados com "1" e checados contra as regras (como em tela).
// - Fora do escopo: shaders GLSL, logs de console, nomes de sistemas (sys) e o próprio dicionário.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = new URL('../src/', import.meta.url).pathname;
const PT_MARK = /[áéíóúâêîôûãõçÁÉÍÓÚÂÊÎÔÛÃÕÇ]/;
// palavras em português sem acento que aparecem na tela (o acento não as pegaria)
const PT_WORDS = /\b(carregamento|falhou|demorou|casa|mago|magia|vila|castelo|dragao|reino|aldeao|cacador|pescador|capitao|irma|velha|bau|tesouro|poco|arvore|pedra|fogo|agua|terra|vento|gelo|raio|lobo|raposa|feiticeiro|guerreiro|arqueiro|cavaleiro|jardim|floresta|lago|rio|montanha|caverna|masmorra|andar|sala|porta|chave|voce|tambem|entao|esta|sao|parabens|obrigado|desculpe|faz|mana|recarga|custo|custa|dano|vida|estilo|uso|trocar|troca|ativa|ativo|volta|voltar|ponto|modo|girar|rodinha|mira|eixo)\b/i;
const isPT = s => PT_MARK.test(s) || PT_WORDS.test(s);

// ---------- dicionários: avalia só o literal do objeto (os arquivos são só dados) ----------
function dictOf(file, marker) {
  const src = readFileSync(join(ROOT, file), 'utf8');
  const i = src.indexOf(marker);
  const start = src.indexOf('{', i);
  let depth = 0, j = start;
  for (; j < src.length; j++) { if (src[j] === '{') depth++; if (src[j] === '}') { depth--; if (!depth) break; } }
  return new Function(`return (${src.slice(start, j + 1)});`)();
}
const EN = dictOf('ui/i18n.js', 'const EN = {');
const EN2 = dictOf('ui/i18n_en2.js', 'export const EN2 = {');
Object.assign(EN, EN2);

// ---------- regras: as literais de i18n.js + as geradas dos modelos ${...} do EN2 ----------
const i18nSrc = readFileSync(join(ROOT, 'ui/i18n.js'), 'utf8');
const rulesStart = i18nSrc.indexOf('const RULES = [');
const rulesEnd = i18nSrc.indexOf('];', rulesStart) + 1; // posição logo depois do ']'
const RULES = new Function('EN', `return (${i18nSrc.slice(rulesStart + 'const RULES = '.length, rulesEnd)});`)(EN); // as regras citam EN (ex.: "Combo: X")
const PH = /\$\{(?:[^{}]|\{[^{}]*\})*\}/g;
for (const [pt, en] of Object.entries(EN2).sort((a, b) => b[0].replace(PH, '').length - a[0].replace(PH, '').length)) {
  if (!pt.includes('${')) continue;
  const vars = pt.match(PH), parts = pt.split(PH).map(p => p.replace(/[.*+?^$()|[\]\\{}]/g, '\\$&'));
  const re = new RegExp('^' + parts.join('(.*?)') + '$', 'u');
  RULES.push([re, m => en.replace(PH, v => { const i = vars.indexOf(v); const cap = i >= 0 ? m[i + 1] : v; return translate(cap)?.trim() ?? cap; })]);
}
function translate(text) {
  const t = text.trim(); if (!t) return null;
  if (EN[t]) return text.replace(t, EN[t]);
  const m = t.match(/^(\p{Extended_Pictographic}️?\s+)(.+)$/u);
  if (m && EN[m[2]]) return text.replace(t, m[1] + EN[m[2]]);
  for (const [re, out] of RULES) { const r = t.match(re); if (r) return text.replace(t, typeof out === 'function' ? out(r) : t.replace(re, out)); }
  return null;
}

// ---------- extração: literais de string (sem comentários) ----------
const unescape = s => s.replace(/\\(.)/g, (_, c) => ({ n: '\n', t: '\t', r: '\r', "'": "'", '"': '"', '\\': '\\' }[c] ?? c));
function literals(src) {
  const out = [];
  let i = 0, line = 1;
  while (i < src.length) {
    const c = src[i];
    if (c === '\n') { line++; i++; continue; }
    if (c === '/' && src[i + 1] === '/') { while (i < src.length && src[i] !== '\n') i++; continue; }
    if (c === '/' && src[i + 1] === '*') { i += 2; while (i < src.length && !(src[i] === '*' && src[i + 1] === '/')) { if (src[i] === '\n') line++; i++; } i += 2; continue; }
    if (c === "'" || c === '"' || c === '`') {
      const q = c, startLine = line, lineStart = src.lastIndexOf('\n', i) + 1, col = i - lineStart;
      let s = '', closed = false;
      i++;
      while (i < src.length) {
        const ch = src[i];
        if (ch === '\n') { line++; if (q !== '`') break; s += ch; i++; continue; }
        if (ch === '\\') { s += src.slice(i, i + 2); i += 2; continue; }
        if (ch === q) { closed = true; i++; break; }
        if (q === '`' && ch === '$' && src[i + 1] === '{') { s += '${}'; let d = 1; i += 2; while (i < src.length && d) { if (src[i] === '{') d++; if (src[i] === '}') d--; if (src[i] === '\n') line++; i++; } continue; }
        s += ch; i++;
      }
      if (closed) out.push({ s: unescape(s), line: startLine, col, lineText: src.slice(lineStart, src.indexOf('\n', lineStart)) });
      continue;
    }
    i++;
  }
  return out;
}
function jsFiles(dir) {
  const out = [];
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) out.push(...jsFiles(p));
    else if (f.endsWith('.js') && !/ui\/i18n/.test(p)) out.push(p); // o dicionário não é interface
  }
  return out;
}
// nomes de sistemas do laço (main.js: sys('nome', ...)) — rótulos de debug, não texto de tela
const mainSrc = readFileSync(join(ROOT, 'main.js'), 'utf8');
const SYS_NAMES = new Set([...mainSrc.matchAll(/sys\('([^']+)'/g)].map(m => m[1]));
const missing = [];
const INTERNAL_IDS = new Set(['mana']); // ids de dado, não rótulos (ex.: hasMut(list, 'mana'))
function checkText(s, where) {
  const t = s.replace(/\$\{\}/g, '1').trim();
  if (!t || !isPT(t)) return;
  if (INTERNAL_IDS.has(t)) return;
  if (/^https?:\/\//.test(t)) return; // URL, não texto
  if (!/\s/.test(t) && /[-_]/.test(t)) return; // um token com - ou _ é chave/identificador ("reino-config")
  if (SYS_NAMES.has(t)) return;
  if (!translate(t)) missing.push(`${where}: ${JSON.stringify(t)}`);
}
for (const f of jsFiles(ROOT)) {
  const rel = f.slice(ROOT.length);
  const src = readFileSync(f, 'utf8');
  for (const { s, line, col, lineText } of literals(src)) {
    if (/gl_FragColor|void main|texture2D|diffuseColor/.test(s)) continue; // shader GLSL, nunca vai para a tela
    if (/position:fixed|@keyframes/.test(s)) continue; // CSS em string, não texto
    if (/console\.(log|warn|error|info|debug)/.test(lineText)) continue; // log de dev
    if (s.trim().startsWith('[')) continue; // prefixo de log ("[save] ...")
    if (/id:\s*$/.test(lineText.slice(0, col))) continue; // id de dado (ex.: id: 'raio'), não rótulo
    if (s.includes('<')) {
      // HTML: cada nó de texto é traduzido separado — checa pedaço por pedaço
      for (const run of s.split(/<[^>]*>/g)) checkText(run, `${rel}:${line}`);
    } else {
      if (/\(\s*$/.test(s)) continue; // fragmento de concatenação ("Câmera indisponível (")
      if (/^\s|\s$/.test(s)) continue; // fragmento ("Botão " + n)
      checkText(s, `${rel}:${line}`);
    }
  }
}
// HTML: nós de texto + title/placeholder/alt
const html = readFileSync(join(ROOT, 'index.html'), 'utf8');
const htmlText = html.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<style[\s\S]*?<\/style>/g, '');
for (const m of htmlText.matchAll(/>([^<]+)</g)) {
  const t = m[1].trim();
  if (t && isPT(t) && !translate(t)) missing.push(`index.html: ${JSON.stringify(t)}`);
}
for (const m of html.matchAll(/(?:title|placeholder|alt)="([^"]+)"/g)) {
  if (isPT(m[1]) && !translate(m[1])) missing.push(`index.html attr: ${JSON.stringify(m[1])}`);
}

test('todos os textos da interface têm tradução para o inglês', () => {
  assert.equal(missing.length, 0, `\nFaltam ${missing.length} traduções:\n` + missing.slice(0, 200).join('\n') + (missing.length > 200 ? `\n... e mais ${missing.length - 200}` : ''));
});

// ---------- M30 (polimento final): sem chaves duplicadas no dicionário ----------
// O esbuild avisa `duplicate-object-key` e a última ocorrência vence em silêncio:
// quem edita uma cópia não vê efeito nenhum. Conta as chaves dentro do literal do
// objeto (o mesmo recorte que o dictOf usa — fora dele há `'x':` que não é chave).
function dictKeys(file, marker) {
  const src = readFileSync(join(ROOT, file), 'utf8');
  const i = src.indexOf(marker);
  const start = src.indexOf('{', i);
  let depth = 0, j = start;
  for (; j < src.length; j++) { if (src[j] === '{') depth++; if (src[j] === '}') { depth--; if (!depth) break; } }
  return [...src.slice(start, j + 1).matchAll(/'((?:[^'\\]|\\.)*)'\s*:/g)].map(m => m[1]);
}
test('dicionários de inglês sem chaves duplicadas (M30)', () => {
  for (const [f, marker] of [['ui/i18n.js', 'const EN = {'], ['ui/i18n_en2.js', 'export const EN2 = {']]) {
    const seen = new Map();
    for (const k of dictKeys(f, marker)) seen.set(k, (seen.get(k) || 0) + 1);
    const dups = [...seen.entries()].filter(([, n]) => n > 1).map(([k, n]) => `${n}× ${JSON.stringify(k)}`);
    assert.equal(dups.length, 0, `${f}: chaves duplicadas:\n` + dups.join('\n'));
  }
});
