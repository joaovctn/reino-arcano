import { clamp } from './core/math.js';
// Perfis de qualidade: o celular começa no Médio, o PC no Alto.
export const MOBILE = (typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches) || (typeof navigator !== 'undefined' && /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent));
export const LEVELS = ['Baixo', 'Médio', 'Alto'];
// Placa de vídeo integrada (Intel, AMD de notebook, chips de celular) começa no Médio, mesmo no PC:
// o Alto desenha 1,5× mais pixels e sombras 4× maiores. A pessoa pode subir depois nas configurações.
export const GPU = (() => { try { const g = document.createElement('canvas').getContext('webgl2'), e = g?.getExtension('WEBGL_debug_renderer_info'); return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : ''; } catch { return ''; } })();
const WEAK = /intel|iris|uhd|hd graphics|mali|adreno|powervr|apple gpu|radeon\(tm\) graphics|vega \d+ graphics|swiftshader|llvmpipe/i.test(GPU);
export let level = MOBILE || WEAK ? 1 : 2;
try { const s = localStorage.getItem('reino-q2'); if (s !== null) level = clamp(+s, 0, 2); } catch { /* sem armazenamento */ }
// Qualidade AUTOMÁTICA: ligada por padrão. Quem escolhe Baixo/Médio/Alto na mão desliga o
// automático e a escolha manual manda. No automático, o jogo pode trocar o PERFIL entre
// partidas conforme o FPS (ver adapt() em main.js) — nunca no meio de uma partida.
export let qAuto = true;
try { qAuto = localStorage.getItem('reino-qauto') !== '0'; } catch { /* sem armazenamento */ }
export function setQualityLevel(n) { try { localStorage.setItem('reino-q2', clamp(n, 0, 2)); } catch { /* ignora */ } }
export function setQAuto(on) { try { localStorage.setItem('reino-qauto', on ? '1' : '0'); } catch { /* ignora */ } }
// ratio: resolução em que o jogo abre; peak: até onde ela sobe sozinha quando a placa de vídeo está folgada (o ratio 1 num celular de 1080p desenha só 432 linhas)
// cells: quadrados por bloco de terreno de 200 m (80 = detalhe de 2,5 m)
export const Q = [
  { ratio: .75, peak: .9, shadow: 0, bloom: false, fxaa: false, cells: 32, lodK: 4, hiDist: 120, trees: 1500, treeNear: 90, cards: 0, grassR: 0, grassN: 0, parts: 700, debris: 60, enemies: 7, clouds: 14, envEvery: 30 },
  { ratio: 1, peak: 1.5, shadow: 2048, bloom: true, fxaa: true, cells: 50, lodK: 5, hiDist: 190, trees: 2600, treeNear: 110, cards: 36, grassR: 65, grassN: 2, parts: 1400, debris: 110, enemies: 10, clouds: 24, envEvery: 15 },
  { ratio: 1.25, peak: 1.8, shadow: 4096, bloom: true, fxaa: false, cells: 80, lodK: 5, hiDist: 250, trees: 4200, treeNear: 150, cards: 64, grassR: 95, grassN: 3, parts: 2600, debris: 200, enemies: 14, clouds: 36, envEvery: 8 }
][level];
export function cycleQuality() { // ciclo: Automático → Baixo → Médio → Alto → Automático…
  const next = qAuto ? 0 : level >= 2 ? -1 : level + 1; // -1 = voltar ao Automático
  if (next < 0) setQAuto(true); else { setQAuto(false); setQualityLevel(next); }
  location.reload();
}

// Endereço da API do placar online (ASP.NET Core). Vazio = só placar local no aparelho.
// Depois de publicar a API, coloque aqui, por exemplo: 'https://reino-arcano-api.onrender.com'
export const API_URL = 'https://reino-arcano-api.onrender.com';

// dificuldade: multiplica a vida dos inimigos, o dano que você recebe e os cristais ganhos
export const DIFFS = [
  { name: 'Fácil', icon: '🌱', hp: .7, dmg: .6, reward: .7 },
  { name: 'Normal', icon: '⚔️', hp: 1, dmg: 1, reward: 1 },
  { name: 'Difícil', icon: '💀', hp: 1.45, dmg: 1.4, reward: 1.6 }
];
export const diff = { i: (() => { try { const v = +localStorage.getItem('reino-dif'); return v >= 0 && v <= 2 && localStorage.getItem('reino-dif') !== null ? v : 1; } catch { return 1; } })() };
export const D = () => DIFFS[diff.i];
export function cycleDifficulty() { diff.i = (diff.i + 1) % 3; try { localStorage.setItem('reino-dif', diff.i); } catch { /* ignora */ } return D(); }
export const VERSION = 'v136.0'; // aparece no menu e no diagnóstico (ajuda a saber qual versão a pessoa tem)
