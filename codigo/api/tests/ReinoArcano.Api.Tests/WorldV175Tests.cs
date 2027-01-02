using ReinoArcano.Api.World;
using Xunit;

namespace ReinoArcano.Api.Tests;

// v175: fôlego (descanso) — junta só fora do mundo, pelo relógio do servidor, na hora de entrar; dobra XP e maestria de ABATE e mais nada;
// gasto exato; e as tentativas de trapaça (entra-e-sai, relógio que recua, carimbo absurdo, pedido do cliente).
public class WorldV175Tests
{
    private const double CX = 98, CZ = 24; private const long T0 = 2_000_000_000;
    private static Player Add(Zone z, int id, string cls = "warrior", int lv = 30, int acc = 0, Character? c = null) { c ??= Character.FromJson(null, cls); if (c.Level == 1) c.Level = lv; var p = new Player(id, acc == 0 ? id : acc, "Heroi" + id, c); z.Join(p); p.Hp = c.MaxHp; foreach (var k in Data.Skills.Keys) c.Uses[k] = 1_000_000; return p; }
    private static void Cast(Zone z, Player p, Mob m, string skill) { p.Ready.Clear(); p.Windows.Clear(); p.Mp = 100; p.StunT = 0; z.Handle(p, new CastCmd(skill, 0)); z.Handle(p, new HitCmd([m.Id])); }
    private static List<object[]> Ev(Player p, string k) => p.Ev.Where(e => (string)e[0] == k).ToList();
    private static long Sum(Player p, string k) => Ev(p, k).Sum(e => Convert.ToInt64(e[1]));
    private static (Zone Z, Player P, Mob M) Field(int d, int seed = 7)
    {
        var z = new Zone(seed) { SkyFixed = "clear", ClockFixed = T0 }; var m = z.Mobs.First(o => !o.Boss && o.Inst == 0 && o.S.Id == "orc" && o.Job is null); foreach (var o in z.Mobs) if (o != m) { o.Hp = 0; o.RespawnT = 1e9; }
        var p = Add(z, 1, "warrior", m.Lv - d); p.InvulnT = 0; p.X = p.LX = CX; p.Z = p.LZ = CZ; m.X = m.HomeX = CX; m.Z = m.HomeZ = CZ + 2.2; Again(m, p); return (z, p, m);
    }
    private static void Again(Mob m, Player p) { m.Hp = m.MaxHp = 100; m.Threat.Clear(); m.Threat[p.Id] = 100; m.ArmBy.Clear(); m.State = 2; m.RespawnT = 1e9; }
    private static void Kill(Zone z, Player p, Mob m) { Again(m, p); m.Hp = 1; p.Ev.Clear(); Cast(z, p, m, "basic_sword"); Assert.False(m.Alive); }
    private static int Pts(Player p) => p.C.Mst.GetValueOrDefault("sword_1h");

    [Fact] public void Teto_e_ganho_pelo_tempo_fora()
    {
        foreach (var lv in new[] { 1, 12, 30, 70, 100 }) { var cap = Data.RestCap(lv); Assert.Equal((int)(Data.XpNeed(lv) * 3.0), cap); Assert.Equal(0, Data.RestGain(lv, 0)); Assert.Equal(0, Data.RestGain(lv, Data.RestMin - 1)); Assert.Equal(cap, Data.RestGain(lv, Data.RestFull)); Assert.Equal(cap, Data.RestGain(lv, long.MaxValue)); Assert.Equal(0, Data.RestGain(lv, -5)); Assert.Equal(0, Data.RestGain(lv, long.MinValue)); Assert.InRange(Data.RestGain(lv, Data.RestFull / 2), cap / 2 - 1, cap / 2 + 1); }
        Assert.Equal(1800, Data.RestMin); Assert.Equal(86400, Data.RestFull);
        // a justificativa do número: a 150 abates/h de monstro do nível, o teto nunca passa de ~1 h de caça (orc, nível 12: 150 × 110 XP)
        var orc = Data.MobById["orc"]; Assert.True(Data.RestCap(orc.Lv) <= 150 * orc.Xp); Assert.True(Data.RestCap(orc.Lv) >= 150 * orc.Xp / 4);
    }
    [Fact] public void Junta_so_fora_e_so_pelo_relogio_do_servidor()
    {
        var z = new Zone(5) { ClockFixed = T0 }; var c = Character.FromJson("{\"Level\":30}", "warrior"); Assert.Equal(0, c.Rest); Assert.Equal(0, c.RestAt); // herói antigo: sem os campos
        var p = Add(z, 1, c: c); Assert.Equal(0, c.Rest); Assert.Equal(T0, c.RestAt); Assert.Empty(Ev(p, "rest")); int cap = Data.RestCap(30);
        z.ClockFixed = T0 + 9 * 3600; z.Tick(.05); Assert.Equal(0, c.Rest); // 9 h DENTRO do jogo: nada
        z.Leave(p.Id); Assert.Equal(T0 + 9 * 3600, c.RestAt); z.ClockFixed += Data.RestMin - 1; p.Ev.Clear(); z.Join(p); Assert.Equal(0, c.Rest); Assert.Empty(Ev(p, "rest")); // 29 min fora: não conta
        for (int i = 0; i < 200; i++) { z.Leave(p.Id); z.ClockFixed += 600; z.Join(p); z.ClockFixed += 5; } Assert.Equal(0, c.Rest); // entra-e-sai 200 vezes (33 h ao todo): nada
        z.Leave(p.Id); z.ClockFixed += 12 * 3600; p.Ev.Clear(); z.Join(p); Assert.InRange(c.Rest, cap / 2 - 1, cap / 2 + 1); Assert.Single(Ev(p, "rest")); Assert.Equal(z.Clock, c.RestAt);
        z.Leave(p.Id); z.ClockFixed += 40 * 24 * 3600; z.Join(p); Assert.Equal(cap, c.Rest); // 40 dias: teto, não mais
        z.Leave(p.Id); z.ClockFixed += 24 * 3600; p.Ev.Clear(); z.Join(p); Assert.Equal(cap, c.Rest); Assert.Empty(Ev(p, "rest")); // já cheio: não avisa de novo
        // gravar e ler de volta guarda os dois campos
        var back = Character.FromJson(c.ToJson(), "warrior"); Assert.Equal(cap, back.Rest); Assert.Equal(c.RestAt, back.RestAt);
        Assert.Equal(cap, Convert.ToInt32(z.Me(p).GetType().GetProperty("rest")!.GetValue(z.Me(p))));
    }
    [Fact] public void Relogio_que_recua_carimbo_absurdo_e_dado_estragado_nao_dao_folego()
    {
        var z = new Zone(5) { ClockFixed = T0 }; var p = Add(z, 1); var c = p.C; z.Leave(p.Id);
        z.ClockFixed = T0 - 30 * 24 * 3600; z.Join(p); Assert.Equal(0, c.Rest); Assert.Equal(z.Clock, c.RestAt); // relógio recuou um mês: nada, e o carimbo volta a andar com ele
        z.Leave(p.Id); c.RestAt = long.MaxValue; z.Join(p); Assert.Equal(0, c.Rest); Assert.Equal(z.Clock, c.RestAt); // carimbo no futuro
        z.Leave(p.Id); c.RestAt = long.MaxValue; z.Leave(p.Id); var j = Character.FromJson("{\"Level\":30,\"Rest\":-9,\"RestAt\":-77}", "warrior"); Assert.Equal(0, j.Rest); Assert.Equal(0, j.RestAt);
        j = Character.FromJson("{\"Level\":30,\"Rest\":2147483647,\"RestAt\":1}", "warrior"); Assert.Equal(Data.RestCap(30), j.Rest); // fôlego gravado acima do teto: cortado ao ler
        var q = Add(z, 2, c: j); Assert.Equal(Data.RestCap(30), j.Rest); // carimbo de 1970: é só "muito tempo fora" — teto, sem estourar a conta
        var low = Character.FromJson(null, "warrior"); low.Level = 2; low.Rest = 999_999; var r = Add(z, 3, c: low); Assert.Equal(Data.RestCap(2), low.Rest); // nível baixou (renascer) com fôlego de nível alto: cortado ao entrar
    }
    [Fact] public void Dois_herois_da_mesma_conta_juntam_cada_um_o_seu_e_reconexao_nao_conta()
    {
        var z = new Zone(5) { ClockFixed = T0 }; var a = Add(z, 1, "warrior", 30, acc: 100); z.Leave(a.Id); var b = Add(z, 2, "mage", 30, acc: 100);
        z.ClockFixed = T0 + 12 * 3600; z.Leave(b.Id); z.Join(a); Assert.InRange(a.C.Rest, Data.RestCap(30) / 2 - 1, Data.RestCap(30) / 2 + 1); // o guerreiro ficou 12 h fora enquanto o mago jogava
        z.ClockFixed += 60; z.Leave(a.Id); z.Join(b); Assert.Equal(0, b.C.Rest); // o mago saiu há 1 min
        // conexão que caiu: o herói continua no mundo (Vanish/Back), não é "fora"
        z.Vanish(b); z.ClockFixed += 12 * 3600; z.Back(b); Assert.Equal(0, b.C.Rest);
    }
    [Fact] public void Abate_com_folego_dobra_xp_e_maestria_e_gasta_exato()
    {
        var (z0, p0, m0) = Field(0); Kill(z0, p0, m0); long x = Sum(p0, "xp"), g0 = Sum(p0, "gold"); Assert.True(x > 0); Assert.Equal(10, Pts(p0)); // régua: sem fôlego
        var (z, p, m) = Field(0); p.C.Rest = (int)x + 7; Kill(z, p, m); Assert.Equal(2 * x, Sum(p, "xp")); Assert.Equal(7, p.C.Rest); Assert.Equal(20, Pts(p));
        Assert.Equal(g0, Sum(p, "gold")); Assert.Equal(p0.C.Mats.Values.Sum(), p.C.Mats.Values.Sum()); Assert.Equal(p0.C.Bag.Count, p.C.Bag.Count); // ouro, material e queda: iguais ao abate sem fôlego (mesma semente)
        Kill(z, p, m); Assert.Equal(x + 7, Sum(p, "xp")); Assert.Equal(0, p.C.Rest); Assert.Equal(40, Pts(p)); // o resto: só os 7 que sobravam, nunca negativo
        Kill(z, p, m); Assert.Equal(x, Sum(p, "xp")); Assert.Equal(0, p.C.Rest); Assert.Equal(50, Pts(p)); // acabou: tudo normal
    }
    [Fact] public void Nao_dobra_onde_nao_deve_e_o_cliente_nao_pede()
    {
        var (z, p, m) = Field(0); p.C.Rest = 5000; long gold = p.C.Gold;
        p.Ev.Clear(); z.GiveXp(p, 100); Assert.Equal(100, Sum(p, "xp")); Assert.Equal(5000, p.C.Rest); // XP que não é de abate (missão, evento, arena…): passa por GiveXp sem tocar no fôlego
        z.MstGain(p, "sword_1h", 10); Assert.Equal(10, Pts(p)); Assert.Equal(5000, p.C.Rest); // maestria fora de abate (arena)
        foreach (var what in new[] { "rest", "folego", "descanso", "xp" }) { z.Handle(p, new ActCmd(what, ["999999"])); z.Handle(p, new ActCmd(what, [])); } Assert.Equal(5000, p.C.Rest); Assert.Equal(gold, p.C.Gold);
        // monstro cinza: nem dobra nem gasta
        var (z2, q, m2) = Field(Data.ThreatGray); q.C.Rest = 5000; Kill(z2, q, m2); var (z3, q0, m3) = Field(Data.ThreatGray); Kill(z3, q0, m3); Assert.Equal(Sum(q0, "xp"), Sum(q, "xp")); Assert.Equal(5000, q.C.Rest); Assert.Equal(0, Pts(q));
        // o carimbo anda com o abate: servidor que cai com o herói dentro não transforma tempo jogado em tempo fora
        z.ClockFixed = T0 + 5 * 3600; Kill(z, p, m); Assert.Equal(T0 + 5 * 3600, p.C.RestAt);
    }
    [Fact] public void No_nivel_maximo_o_folego_paga_a_maestria()
    {
        var (z, p, m) = Field(0); p.C.Level = Data.MaxLevel; p.C.Xp = 0; m.Lv = Data.MaxLevel; p.C.Rest = 1_000_000; Kill(z, p, m);
        Assert.Empty(Ev(p, "xp")); Assert.Equal(Data.MaxLevel, p.C.Level); Assert.Equal(0, p.C.Xp); Assert.Equal(20, Pts(p)); Assert.InRange(p.C.Rest, 1, 999_999); int spent = 1_000_000 - p.C.Rest;
        p.C.Rest = 3; Kill(z, p, m); Assert.Equal(0, p.C.Rest); Assert.Equal(40, Pts(p)); Kill(z, p, m); Assert.Equal(50, Pts(p)); Assert.True(spent > 3);
    }
    [Fact] public void O_fonte_so_gasta_folego_num_lugar()
    {
        var dir = Path.Combine(Environment.GetEnvironmentVariable("REINO_API") ?? Path.Combine(AppContext.BaseDirectory, "..", "..", "..", "..", ".."), "src", "ReinoArcano.Api", "World"); if (!Directory.Exists(dir)) return; /* sem o código-fonte por perto (imagem de build): nada a conferir */
        int spend = 0, rested = 0; foreach (var f in Directory.GetFiles(dir, "*.cs")) { if (Path.GetFileName(f) == "Zone.Rest.cs") continue; var s = File.ReadAllText(f); spend += s.Split("RestSpend(").Length - 1; rested += s.Split("Rested(p, m)").Length - 1; Assert.False(s.Contains("C.Rest +=") || s.Contains("c.Rest +=")); }
        Assert.Equal(1, spend); Assert.Equal(2, rested); /* o abate (XP) e o MstKilled do mesmo abate */
    }
}
