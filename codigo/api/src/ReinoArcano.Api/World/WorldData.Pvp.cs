namespace ReinoArcano.Api.World;

// v171: PvP EQUILIBRADO — poder nivelado, temporada de 28 dias e balanço medido.
//
// PODER NIVELADO. Dentro de QUALQUER partida (arena, desafio, Vale: tudo é Zone.MatchOf) o herói luta com os atributos de Data.Leveled:
// o nível efetivo é PvpLv para todos e a peça vestida não soma nada. É o ÚNICO lugar de onde saem os números "de partida"; Character.MaxHp,
// Atk e Armor devolvem o que está aqui enquanto Character.Pristine está ligado (quem liga e desliga é Zone.DurSync).
//   NEUTRALIZADO   nível · degrau, raridade e +N da peça · encantamento · joia · efeito de conjunto, selo de ruína e álbum · dom de peça (perk)
//                  e peça lendária · talentos e especialização · renascimento · bônus numérico de maestria · desgaste · elixir e poção
//                  · nível de uso da técnica (todo caminho escolhido já vale na forma mestre; ninguém ganha por ter usado mais)
//   VALE (montagem) classe · tipo de arma na mão · caminho escolhido em cada técnica · variação de maestria escolhida (do tipo na mão)
//   TÉCNICAS        as duas pontas têm o kit inteiro da classe aberto, menos as supremas (Zone.Cast). O cliente mostra igual (online.locked).
// O dano de um golpe é uma FATIA da vida do alvo (Zone.Duel): a vida igual para todos é o que faz o número na tela sair igual.
// PvpLv = 20 é o último degrau de DuelLv: é onde DuelK foi medido com o kit inteiro e as formas mestres (BalanceTests).
//
// TEMPORADA. 28 dias pelo relógio (UTC), contados de SeasonEpoch; ninguém agenda nada: a virada acontece quando alguém entra, luta ou abre o placar
// depois da data (Zone.TurnSeason para o pódio, Zone.Elo para cada herói). Na virada o herói guarda um terço da distância até 1000
// (queda suave) e, se lutou SeasonMin vezes, leva o TÍTULO da liga em que terminou. Prêmio é só de aparência: nada de ouro nem de poder.
//
// PONTOS. Elo comum (K = EloK, esperado pela diferença de pontos). Só vale ponto partida entre jogadores de verdade de CONTAS diferentes;
// contra a MESMA conta, no mesmo dia, as lutas valem PvpRepeat (cheio, cheio, cheio, metade, metade) e depois nada: combinar resultado não rende.
// Sair no meio é derrota inteira (Zone.Forfeit). O Vale não pontua: lugar vazio vira mercenário, e robô não dá ranking.
public record PvpFit(int Lv, double Hp, double Atk, double Armor);
public record Division(string Id, string Icon, string Name, int From, string Title);
public static partial class Data
{
    public const int PvpLv = 20;
    /// <summary>Os atributos "de partida" do herói: dependem SÓ da classe. Nível, peças, encantamentos, joias, conjuntos, talentos e renascimento ficam de fora.</summary>
    public static PvpFit Leveled(Character c) => (fits ??= Classes.ToDictionary(k => k.Key, k => new PvpFit(PvpLv, Math.Round((100 + (PvpLv - 1) * 16) * k.Value.HpMul), (13 + (PvpLv - 1) * 4) * k.Value.DmgMul, k.Value.Def + (PvpLv - 1) * 1.2)))[c.Cls];
    private static Dictionary<string, PvpFit>? fits; // v172: uma ficha por classe, montada uma vez (MaxHp/Atk/Armor leem isto por lutador a cada passo da partida)

    // ---------- temporada ----------
    public const int SeasonDays = 28, SeasonEpoch = 20819, SeasonMin = 5, SeasonOld = 100000; // SeasonEpoch: 1º de janeiro de 2027 (dia corrido UTC) · SeasonOld: acima disto o carimbo ainda é do calendário antigo (ano*100 + mês)
    public const int EloStart = 1000, EloFloor = 100, EloK = 32, EloKeep = 3; // EloKeep: na virada guarda 1/3 da distância até EloStart
    public const int PodiumWins = 3; // v172: o pódio pede, além das SeasonMin lutas, pelo menos isto de vitórias (cinco derrotas numa temporada vazia não fazem um campeão)
    private static long SeasonOrd(int s) => s == 0 ? long.MinValue : s >= SeasonOld ? s - (long)int.MaxValue : s; // 0 = nunca carimbado · carimbo do calendário antigo (ano*100 + mês) vem antes de qualquer temporada nova
    /// <summary>"now" é uma temporada DEPOIS de "stamp"? A virada (do herói, do pódio, do balanço) só acontece para a frente: relógio que recua não rebaixa nem zera de novo.</summary>
    public static bool SeasonAfter(int now, int stamp) => SeasonOrd(now) > SeasonOrd(stamp);
    public static int SeasonOf(int day) => (int)Math.Floor((day - SeasonEpoch) / (double)SeasonDays) + 1;
    /// <summary>Dias que faltam para a temporada virar (de SeasonDays até 1).</summary>
    public static int SeasonLeft(int day) => SeasonDays - (((day - SeasonEpoch) % SeasonDays) + SeasonDays) % SeasonDays;
    private static Division[]? divisions; // preguiçoso: Titles (WorldData.Frost.cs) lê isto ao nascer, e a ordem de criação entre arquivos não é garantida
    public static Division[] Divisions => divisions ??=
    [
        new("pedra", "🪨", "Pedra", 0, ""), new("bronze", "🥉", "Bronze", 960, "Gladiador de Bronze"), new("prata", "🥈", "Prata", 1060, "Gladiador de Prata"), new("ouro", "🥇", "Ouro", 1160, "Gladiador de Ouro"),
        new("aco", "💠", "Aço Negro", 1280, "Gladiador de Aço Negro"), new("lenda", "👑", "Lenda", 1420, "Lenda da Arena"),
    ];
    public static Division DivisionOf(int elo) => Divisions.Last(d => elo >= d.From);
    public static int EloDrop(int elo) => EloStart + (elo - EloStart) / EloKeep;
    /// <summary>Pontos que o lado "mine" ganha se vencer o lado "foe" (e que o outro perde): vencer alguém mais forte vale mais.</summary>
    public static int EloGain(double mine, double foe) => Math.Max(1, (int)Math.Round(EloK * (1 - 1 / (1 + Math.Pow(10, (foe - mine) / 400)))));
    public static readonly double[] PvpRepeat = [1, 1, 1, .5, .5]; // enésima luta do dia contra a MESMA conta; além disto não vale ponto nem prêmio
    public const int PvpFoesMax = 24; // quantas contas o herói lembra por dia
    public static double RepeatK(Character c, int day, int acc) { var n = c.ArenaFoeDay == day ? c.ArenaFoes.GetValueOrDefault(acc) : 0; return n < PvpRepeat.Length ? PvpRepeat[n] : 0; }
    private static TitleDef[] PvpTitles => [.. Divisions.Where(d => d.Title != "").Select(d => new TitleDef("liga_" + d.Id, d.Title, $"Termine uma temporada da arena na liga {d.Name}", c => c.Deeds.GetValueOrDefault("liga_" + d.Id) > 0))];

    // ---------- balanço medido ----------
    public const int BalMin = 20; // com menos partidas que isto o painel diz "poucos dados"
    public static string BalKey(string a, string b) => string.CompareOrdinal(a, b) <= 0 ? a + ">" + b : b + ">" + a;
}
