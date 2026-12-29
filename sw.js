// Service worker: guarda o jogo para abrir sem internet.
// - Página do jogo: tenta a rede primeiro (pega a versão nova) e cai no cache se estiver offline.
// - Bibliotecas da CDN (three.js, MediaPipe): cache primeiro, porque a versão é fixa na URL e nunca muda.
// Dois caches: o do JOGO muda a cada versão; o das BIBLIOTECAS (versão fixa na URL) fica para sempre.
// Antes era um cache só, e cada versão nova apagava também as bibliotecas e o modelo da mão (~8 MB).
const CACHE = 'reino-v181', LIBS = 'reino-libs-2';
const CORE = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png'];
// pré-baixadas em segundo plano: assim o jogo abre e reconhece a mão mesmo offline,
// mesmo que a pessoa nunca tenha aberto a câmera com internet
const WARM = [
  'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js',
  // PeerJS, SignalR e Rapier agora vêm junto do jogo (public/libs/): nada de CDN para coop e física
  './libs/peerjs.min.js', './libs/signalr.min.js', './libs/rapier.es.js', './libs/rapier_wasm3d_bg.wasm',
  // MediaPipe agora é hospedado junto do jogo (public/mediapipe/): nada de CDN para o rastreador da mão
  './mediapipe/vision_bundle.mjs', './mediapipe/wasm/vision_wasm_internal.js', './mediapipe/wasm/vision_wasm_internal.wasm',
  './mediapipe/hand_landmarker.task',
  // heróis, moradores e armas: o jogo aberto da cópia guardada continua com o herói de verdade
  './assets/characters/hero.glb', './assets/characters/npc_alchemist.glb', './assets/characters/npc_blacksmith.glb', './assets/characters/npc_gatekeeper.glb', './assets/characters/royal_guard.glb', './assets/weapons/grimoire.glb', './assets/weapons/orb.glb', './assets/weapons/shield.glb', './assets/weapons/staff.glb', './assets/weapons/sword.glb'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
  // não trava a instalação: se algum download falhar, o cache "na hora do uso" (abaixo) cobre
  caches.open(LIBS).then(c => Promise.all(WARM.map(u => c.match(u).then(hit => hit || fetch(u, { mode: 'cors' }).then(r => r.ok && c.put(u, r)).catch(() => {})))));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE && k !== LIBS).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.pathname.includes('/api/')) return; // placar online nunca vem do cache
  if (url.pathname.endsWith('/version.json')) return; // "tem versão nova?" só vale perguntado ao site
  if (req.mode === 'navigate') {
    // navegação (a página): rede primeiro, e sem rede serve o index.html guardado.
    // Só aqui o fallback para index.html é permitido.
    e.respondWith(fetch(req).then(res => { if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); } return res; })
      .catch(() => caches.match(req).then(r => r || caches.match('./index.html'))));
    return;
  }
  if (url.origin === location.origin) {
    // modelos 3D (.glb) e texturas PBR (.jpg/.webp) são pesados e imutáveis: cache primeiro para abrir rápido no 4G!
    if (/\/assets\/.*\.(glb|gltf|jpg|jpeg|webp|png|mp3)$/i.test(url.pathname)) {
      e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(res => {
        if (res.ok) { const copy = res.clone(); caches.open(LIBS).then(c => c.put(req, copy)); }
        return res;
      })));
      return;
    }
    // arquivos do jogo (.js/.mjs/.wasm/.task/...): NUNCA devolva index.html no lugar
    // deles e NUNCA guarde resposta com erro — uma página 404 em HTML guardada sob
    // a URL de um .mjs quebra o import com "Unexpected token '<'" e fica persistindo
    // no cache do aparelho. Sem rede e sem cache: erro de rede honesto, não HTML.
    e.respondWith(fetch(req).then(res => { if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); } return res; })
      .catch(() => caches.match(req).then(r => r || Response.error())));
    return;
  }
  if (/^(cdn\.jsdelivr\.net|storage\.googleapis\.com|unpkg\.com)$/.test(url.host)) {
    e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(res => {
      if (res.ok || res.type === 'opaque') { const copy = res.clone(); caches.open(LIBS).then(c => c.put(req, copy)); }
      return res;
    })));
  }
});
