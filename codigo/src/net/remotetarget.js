// Alvo remoto para a IA do servidor (I14): o amigo MAIS PERTO, para o dano chegar
// lá pela rede. Puro, sem rede nem cena: o Map de peers, o jogador, o "é batalha
// do host" e o envio chegam injetados — dá para testar no Node com peers falsos.
// O alvo tem a mesma cara de um inimigo (x, z, y, radius, alive, hit): a IA lê x/z
// e depois chama hit(dano). O peer lido em x/z é guardado (lastRemote) para o dano
// não trocar de alvo no meio — mas só vale se ele ainda estiver conectado (com
// avatar); senão o hit recalcula o mais perto (M12).
export function createRemoteTarget({ peers, player, isHostBattle, sendTo }) {
  const nearestPeer = () => {
    let best = null, bd = 1e9;
    for (const p of peers.values()) {
      if (!p.avatar) continue;
      const d = Math.hypot(p.avatar.position.x - player.x, p.avatar.position.z - player.z);
      if (d < bd) { bd = d; best = p; }
    }
    return best;
  };
  let lastRemote = null;
  const validRemote = () => lastRemote?.avatar && [...peers.values()].includes(lastRemote) ? lastRemote : null;
  return {
    get x() { lastRemote = nearestPeer(); return lastRemote?.avatar?.position.x ?? 0; },
    get z() { lastRemote = nearestPeer(); return lastRemote?.avatar?.position.z ?? 0; },
    y: 0, radius: .6,
    get alive() { return isHostBattle() && !!nearestPeer(); },
    hit(d) { const p = validRemote() ?? nearestPeer(); if (p) sendTo(p, { hurt: d }); }
  };
}
