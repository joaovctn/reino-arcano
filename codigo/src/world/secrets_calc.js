// Segredos do mapa: doze lugares que nenhum marcador mostra. A pista está no painel; o resto é olhar em volta.
// O servidor tem a mesma lista (api/.../World/WorldData.Frost.cs); um teste confere que as duas são iguais.
export const SECRETS = [
  { id: 'lago', name: 'O Barqueiro', x: -238, z: 232, hint: 'Na margem leste do lago, onde o sol nasce primeiro.', text: 'Um remo partido e um nome riscado: Asterio. Antes de ser titã, ele atravessava gente.' },
  { id: 'vigia', name: 'A Última Vigia', x: 0, z: -338, hint: 'Atrás das ruínas que olham para o norte.', text: 'Marcas de unha na pedra, uma por noite. São trezentas e doze.' },
  { id: 'leste', name: 'O Banquete Frio', x: 494, z: 200, hint: 'Nas costas do castelo do leste.', text: 'A mesa ainda está posta. Ninguém se levantou para fugir.' },
  { id: 'ruinas', name: 'O Trono Rachado', x: -556, z: -452, hint: 'Onde a estrada do norte acaba em muralhas quebradas.', text: 'O trono de Malakor, antes da cripta. Ele se sentou aqui como homem.' },
  { id: 'trigo', name: 'O Espantalho', x: 105, z: 240, hint: 'No meio do trigo, ao sul da cidade.', text: 'O casaco é de guarda real. Alguém desertou para plantar.' },
  { id: 'cinzas', name: 'Pegadas na Cinza', x: -470, z: 500, hint: 'Na beira da terra que arde, a sudoeste.', text: 'Pegadas de criança entram na cinza. As que saem são grandes.' },
  { id: 'areia', name: 'O Poço Seco', x: 690, z: 24, hint: 'No coração da areia rubra.', text: 'No fundo do poço há moedas de um rei que nunca existiu.' },
  { id: 'floresta', name: 'A Árvore que Escuta', x: 560, z: -540, hint: 'Entre os troncos mais velhos, a nordeste.', text: 'Encoste o ouvido. Ela repete a última frase que alguém disse aqui: não olhe para trás.' },
  { id: 'pantano', name: 'A Lanterna Submersa', x: 500, z: 500, hint: 'Uma luz no lodo, a sudeste.', text: 'A lanterna continua acesa debaixo da água. O pavio é novo.' },
  { id: 'nascente', name: 'A Nascente', x: -664, z: -500, hint: 'Siga o rio do oeste até ele ficar estreito e frio.', text: 'A água sai quente da rocha. Embaixo do gelo, algo respira.' },
  { id: 'sul', name: 'O Marco do Sul', x: 95, z: 668, hint: 'Onde a estrada do sul desiste.', text: 'O marco diz a distância até Valdória e até outro lugar. O segundo nome foi apagado.' },
  { id: 'cume', name: 'O Sino Sem Badalo', x: -590, z: -800, hint: 'No alto, depois do Titã de gelo.', text: 'O sino toca sozinho quando alguém morre na cidade. Está tocando baixinho.' }
];
export const SECRET_R = 5, SECRET_NEAR = 26; // descobre a 5 m; a 26 m dá para sentir
export const secretGold = lv => 100 + (lv | 0) * 20;
export const secretNear = (x, z, found) => { let best = null, bd = Infinity; for (const s of SECRETS) { if (found.includes(s.id)) continue; const d = Math.hypot(s.x - x, s.z - z); if (d < bd) { bd = d; best = s; } } return best ? { s: best, d: bd } : null; };
