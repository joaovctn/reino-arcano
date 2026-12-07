// Gêiseres da Costa Vulcânica (item 28): a erupção em si, sem three nem cena.
// @imports-begin
import { rand, rv } from '../core/math.js';
// @imports-end
// Os efeitos (anel, vapor, som, dano) chegam injetados em `fx` para dar para testar
// no Node sem o mundo do jogo; regions.js passa os efeitos de verdade.
// O ponto da erupção SEMPRE carrega a altura do chão (y): sem ela o anel do aviso
// nasce com y NaN (invisível) e o som quebra em p.distanceTo antes do dano (I12).
export const GEYSER_OFF = [[0, 0], [42, -32], [-46, 22], [26, 48], [-22, -52]]; // bocas, em metros a partir do centro da região
export const geyserVents = (R, heightAt) => GEYSER_OFF.map(([dx, dz]) => { const x = R.x + dx, z = R.z + dz; return { x, y: heightAt(x, z), z }; });
// temporizador da erupção: uma a cada 5–9 s enquanto você está na região e o jogo rola.
// t: segundos até a próxima; active: na região do vulcão e jogando. Devolve o novo t e se erupciona.
export function geyserTick(t, dt, active) {
  if (!active) return { t, erupt: false };
  const nt = t - dt;
  if (nt <= 0) return { t: rand(5, 9), erupt: true };
  return { t: nt, erupt: false };
}
// efeitos de verdade da erupção (I14: antes era um objeto literal em world/regions.js,
// conferido só por leitura de código). As dependências chegam injetadas para dar para
// testar no Node; regions.js passa as de verdade. Cada efeito recebe o ponto como
// Vector3 — o som precisa de p.distanceTo e o anel de p.y (sem isso a erupção quebra, I12).
export function geyserFx({ V, shockRing, smoke, glow, sound, hurtArea, damagePlayer, player, S, rand: randFn, rv: rvFn }) {
  return {
    playing: () => S.playing,
    ring: p => shockRing(V(p.x, p.y, p.z), [3, 3.5, 6], 6, 1, 1, .3),
    steam: p => smoke(V(p.x, p.y, p.z), 14, 1.5, 4, 2),
    burst: p => { for (let i = 0; i < 24; i++) glow.add(p.x + rvFn(1.5), p.y, p.z + rvFn(1.5), rvFn(1), randFn(8, 16), rvFn(1), randFn(.5, 1), 1.5, .5, [2, 2.2, 2.4], [.5, .5, .6], .5, .5, -1); },
    boom: p => sound.boom(V(p.x, p.y, p.z)),
    hurt: p => hurtArea(V(p.x, p.y, p.z), 4.5, 20, 24, true),
    hitPlayer: p => { if (Math.hypot(player.x - p.x, player.z - p.z) < 4.5) { damagePlayer(12, { pos: V(p.x, p.y, p.z) }); player.vy = Math.max(player.vy || 0, 9); } }
  };
}
export function pickVent(vents, px, pz) { // prefere as bocas perto de você (60 m); se nenhuma estiver perto, sorteia qualquer uma
  const near = vents.filter(v => Math.hypot(px - v.x, pz - v.z) < 60);
  const list = near.length ? near : vents;
  return list[Math.floor(Math.random() * list.length)];
}
// fx: { playing(), ring(p), steam(p), burst(p), boom(p), hurt(p), hitPlayer(p) }
// delay: 900 ms no jogo (aviso e depois o jato); nos testes passa-se um valor curto.
export function eruptGeyser(p, heightAt, fx, delay = 900) {
  const p3 = { x: p.x, y: heightAt(p.x, p.z), z: p.z }; // altura sempre preenchida, mesmo se a boca vier sem y
  fx.ring(p3); // aviso no chão, como o raio da tempestade
  setTimeout(() => {
    if (!fx.playing()) return;
    fx.steam(p3); // coluna de vapor
    fx.burst(p3); // brasas e pedras voando
    fx.boom(p3);
    fx.hurt(p3); // inimigos: dano + empurrão
    fx.hitPlayer(p3); // você: dano + arremesso para cima
  }, delay);
  return p3;
}
