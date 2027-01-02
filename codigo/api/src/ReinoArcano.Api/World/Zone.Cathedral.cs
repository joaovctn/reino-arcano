namespace ReinoArcano.Api.World;

// Catedral Submersa (níveis 12 a 15): acender três círios no escuro e, no fim, ficar na luz quando o sino toca.
// Também mora aqui o modo heroico, que vale para as três masmorras.
public partial class Zone
{
    // ---------- modo heroico ----------
    public const double HeroHp = 2.2, HeroDmg = 1.7; public const int HeroUp = 4; // quantos níveis a mais o heroico pede
    public static readonly string[] HeroAffixes = ["veloz", "vampira", "espinhosa", "blindada"];
    public string HeroAffix => HeroAffixes[Math.Abs(WeekOf(Day)) % HeroAffixes.Length]; // muda toda segunda-feira, junto com o Abismo
    private void Harden(Mob m) { if (!runs.TryGetValue(m.Inst, out var r) || !r.Hero || m.Body is not null) return; m.MaxHp = m.Hp = Math.Round(m.MaxHp * HeroHp); m.Dmg *= HeroDmg; m.Affix = [HeroAffix]; if (Has(m, "veloz")) m.S = m.S with { Speed = m.S.Speed * 1.2 }; }
    private static int NeedLv(string kind, bool hero) => (kind switch { "fornalha" => Data.FurnaceLv, "catedral" => Data.CathedralLv, "raiz" => Data.RootLv, "trono" => Data.ThroneLv, "carcaca" => Data.CarcassLv, "raide" => Data.RaidLv, "desafio" => Data.WeeklyLv, "abismo" => Data.AbyssLv, _ => Data.CryptLv }) + (hero ? HeroUp : 0);
    // prêmio do heroico: o dobro de ouro, essência e, na primeira vez do dia em cada masmorra, uma peça já encantada
    private void HeroReward(Player p, Run r, int gold, string[] pool)
    {
        p.C.Gold += gold; p.Say("gold", gold, 0); AddMat(p, "essencia", 5); AddMat(p, "pedra", 1); Deed(p, "heroi"); Deed(p, "hero_" + r.Kind); Advance(p, "run:heroica");
        if (p.C.HeroDay != Day) { p.C.HeroDay = Day; p.C.HeroDone = []; } if (p.C.HeroDone.Contains(r.Kind)) return; p.C.HeroDone.Add(r.Kind);
        var id = rng.NextDouble() < .06 ? Data.LegendOfBoss[p.C.Cls] : pool[rng.Next(pool.Length)]; Loot(p, id, [Enchants.Roll(Data.Items[id], [], rng)]);
    }

    // ---------- Catedral ----------
    public const double BellEvery = 17, BellFury = 12.5, BellCast = 4.4, BellCastFury = 3.4, BellR = 5.5, CandleHold = 2;
    private static (double X, double Z)[] Altars => [(Data.CryptX - 25, Data.CryptZ + 93), (Data.CryptX - 3, Data.CryptZ + 93), (Data.CryptX - 14, Data.CryptZ + 107)];
    public static (double X, double Z) AltarForTest(int i) => Altars[i]; public Mob SpawnForTest(string sp, double x, double z, int lv, int inst) => Spawn(sp, x, z, lv, inst, 9, 1, 1, "teste", "sineiro");
    private void Cathedral(Run r)
    {
        r.Kind = "catedral"; r.Boss = "O Sineiro Afogado"; r.Total = 3; var (cx, cz) = (Data.CryptX - 14, Data.CryptZ); r.GateZ = cz + 46;
        Drowned(r, cx, cz + 27, "skeleton", "skeleton:atirador", "necro:curandeiro", "skeleton", "skeleton:escudeiro");
    }
    private void Drowned(Run r, double x, double z, params string[] who)
    {
        for (int i = 0; i < who.Length; i++) { var a = i * Math.Tau / who.Length; var s = who[i].Split(':'); GiveJob(Spawn(s[0], x + Math.Cos(a) * 3.6, z + Math.Sin(a) * 3.6, r.Lv, r.Inst, Scale(r.Lv, s[0]) * 1.3 * r.HpK, Scale(r.Lv, s[0]) * 1.05, camp: "catedral"), s.Length > 1 ? s[1] : null); }
    }
    private void TickCathedral(Run r, double dt)
    {
        var team = Players.Values.Where(p => p.Inst == r.Inst && !p.Dead).ToArray(); var (cx, cz) = (Data.CryptX - 14, Data.CryptZ);
        // os círios: parado perto por 2 s, a chama pega. Cada chama acorda quem dormia no escuro
        if (r.Plates.Count > 0)
        {
            foreach (var s in r.Plates.Where(s => s.T < CandleHold))
            {
                if (!team.Any(p => Dist(p.X, p.Z, s.X, s.Z) < 2.8)) { s.T = Math.Max(0, s.T - dt); continue; } if ((s.T += dt) < CandleHold) continue;
                s.T = 1e9; Tell(r, "seal", Math.Round(s.X, 1), Math.Round(s.Z, 1)); Drowned(r, s.X < cx ? s.X + 6 : s.X - 6, s.Z, "spider", r.Plates.Count(q => q.T >= CandleHold) == 2 ? "necro:conjurador" : "skeleton"); foreach (var m in Mobs) if (m.Inst == r.Inst && m.Alive) foreach (var p in team) m.Threat.TryAdd(p.Id, .5);
            }
            if (r.Plates.All(s => s.T >= CandleHold)) { r.Plates = []; r.Lit = true; Tell(r, "bell", "lit"); CathedralStep(r); }
        }
        if (r.Bell is not { Alive: true } boss) return;
        if (r.TollT > 0)
        {
            if ((r.TollT -= dt) > 0) return; var (ax, az) = Altars[r.Altar]; var solo = Players.Values.Count(p => p.Inst == r.Inst) < 2; Tell(r, "bell", "toll");
            foreach (var p in team) if (Dist(p.X, p.Z, ax, az) > BellR && p.InvulnT <= 0) { Wound(p, p.C.MaxHp * (solo ? .45 : .6) * (Active(p, "wall") ? .4 : Active(p, "ward") ? .5 : 1), boss, "badalada"); if (!p.Dead) { p.SlowT = Math.Max(p.SlowT, 2.5); p.Say("slow", 2.5); } }
            return;
        }
        if (!boss.Threat.Any()) return; if ((r.CastT -= dt) > 0 || team.Length == 0) return;
        r.CastT = boss.Phase >= 3 ? BellFury : BellEvery; r.TollT = boss.Phase >= 3 ? BellCastFury : BellCast; r.Altar = (r.Altar + 1 + rng.Next(2)) % 3; // nunca o mesmo duas vezes seguidas
        var (x, z) = Altars[r.Altar]; Tell(r, "bell", "warn", Math.Round(x, 1), Math.Round(z, 1), BellR, r.TollT);
    }
    private void CathedralStep(Run r)
    {
        if (r.Done) return; if (r.Bell is { Alive: false }) { r.Stage = 3; r.TollT = 0; Reward(r); return; }
        if (r.Bell is not null || Mobs.Any(m => m.Inst == r.Inst && m.Alive)) return; var (cx, cz) = (Data.CryptX - 14, Data.CryptZ);
        if (r.Stage == 0) { r.Stage = 1; r.GateZ = cz + 82; r.Plates = [new Plate { X = cx - 10, Z = cz + 56 }, new Plate { X = cx + 10, Z = cz + 64 }, new Plate { X = cx - 6, Z = cz + 75 }]; Tell(r, "furnace", "open"); Tell(r, "bell", "dark"); }
        else if (r.Stage == 1 && r.Lit) { r.Stage = 2; r.GateZ = 1e9; r.CastT = 10; Tell(r, "furnace", "open"); r.Bell = Spawn("troll", cx, cz + 99, r.Lv + 1, r.Inst, Scale(r.Lv, "troll") * 24 * r.HpK, Scale(r.Lv, "troll") * 1.2, 1.55, r.Boss, "sineiro"); }
    }

    // ---------- temporada da arena: fecha sozinha quando alguém aparece depois da data (28 dias, Data.SeasonOf), dá o título ao pódio e recomeça ----------
    // v171: o prêmio é SÓ de aparência (título). O ouro do pódio saiu: com o poder nivelado, ele era a única coisa que combinar resultado ainda rendia.
    public const int SeasonMin = Data.SeasonMin;
    private void TurnSeason()
    {
        if (Season == 0 || !Data.SeasonAfter(Season, Docs.ArenaSeason)) return; /* v172: só anda para a frente */ var old = Docs.ArenaSeason; Docs.ArenaSeason = Season; if (old == 0) return;
        if (old >= Data.SeasonOld && Season < Data.SeasonOld) { foreach (var r in Docs.Ranks) if (r.Season == old) r.Season = Season; return; } // troca de calendário (mês → 28 dias): o placar em curso continua, ninguém é premiado nem rebaixado por isso
        BalTurn(); var top = Docs.Ranks.Where(r => r.Season == old && r.W + r.L >= SeasonMin && r.W >= Data.PodiumWins).OrderByDescending(r => r.Elo).ThenByDescending(r => r.W).DistinctBy(r => r.Acc).Take(3).ToArray();
        Docs.Podium = top.Select((r, i) => new PodiumRow { Acc = r.Acc, Name = r.Name, Cls = r.Cls, Elo = r.Elo, Place = i + 1, Season = old }).ToList(); if (top.Length == 0) return;
        for (int i = 0; i < top.Length; i++)
        {
            if (!Docs.Letters.TryGetValue(top[i].Acc, out var box)) Docs.Letters[top[i].Acc] = box = []; box.Add(new Letter { Name = "Reino", Text = $"A temporada da arena acabou e você ficou em {i + 1}º, com {top[i].Elo} pontos. Prêmio: o título {(i == 0 ? "Campeão da Arena" : "Sangue no Pódio")}." });
            if (ByAccount(top[i].Acc) is { } o) { Laurel(o); ReadLetters(o); Settle(o); }
        }
        foreach (var o in Players.Values) o.Say("sys", $"{top[0].Name} é o campeão da temporada da arena. Uma nova começou!");
    }
    // o título fica com quem subiu ao pódio, mesmo que só volte dias depois
    private void Laurel(Player p) { if (Docs.Podium.FirstOrDefault(r => r.Acc == p.Account) is not { } r) return; var k = r.Place == 1 ? "campeao" : "podio"; if (p.C.LastLaurel == r.Season) return; p.C.LastLaurel = r.Season; Deed(p, k); SendMe(p); }
}
public class PodiumRow { public int Acc { get; set; } public string Name { get; set; } = ""; public string Cls { get; set; } = ""; public int Elo { get; set; } public int Place { get; set; } public int Season { get; set; } }
