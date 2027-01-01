using ReinoArcano.Api.World;
using Xunit;

namespace ReinoArcano.Api.Tests;

// v141: a marca de cada classe (Zone.Sign.cs)
public class WorldV141Tests
{
    private static readonly System.Reflection.BindingFlags Priv = System.Reflection.BindingFlags.NonPublic | System.Reflection.BindingFlags.Instance;
    private static (Zone Z, Player P, Mob M) Hero(string cls, double far = 3)
    {
        var z = new Zone(7) { SkyFixed = "clear" }; var c = Character.FromJson(null, cls); c.Level = 30; var p = new Player(1, 1, "H", c); z.Join(p);
        var m = z.Mobs.First(q => q.S.Id == "orc"); foreach (var o in z.Mobs) if (o != m) o.Hp = 0; m.X = m.HomeX; m.Z = m.HomeZ; m.MaxHp = m.Hp = 1e7; m.StunT = 99; p.X = m.X + far; p.Z = m.Z; p.InvulnT = 99; p.MovedAt = -99; p.SX = p.X; p.SZ = p.Z; return (z, p, m);
    }
    private static double Use(Zone z, Player p, Mob m, string skill, int n = 20)
    {
        double t = 0; for (int i = 0; i < n; i++) { p.Ready.Clear(); p.Windows.Clear(); p.Mp = 100; var hp = m.Hp; z.Handle(p, new CastCmd(skill, 0)); z.Handle(p, new HitCmd([m.Id])); t += hp - m.Hp; m.Fx.Clear(); m.Aura = null; m.X = m.HomeX; m.Z = m.HomeZ; } // algumas técnicas empurram: o monstro volta ao lugar
        return t / n;
    }
    private static void Hurt(Zone z, Player p, Mob m, double raw) => typeof(Zone).GetMethod("Hurt", Priv)!.Invoke(z, [p, m, raw, "golpe"]);

    [Fact] public void Guerreiro_devolve_na_proxima_tecnica_o_que_aguentou()
    {
        var (z, p, m) = Hero("warrior"); var plain = Use(z, p, m, "heavy_cleave", 40); p.InvulnT = 0; Hurt(z, p, m, p.C.MaxHp * .5); Assert.InRange(p.Venge, Zone.VengeMin, 1); Assert.True(p.Buffs["vinganca"] > 0);
        var v = p.Venge; p.Ev.Clear(); var hit = Use(z, p, m, "heavy_cleave", 1); Assert.Equal(0, p.Venge); Assert.Contains(p.Ev, e => (string)e[0] == "sign" && (string)e[1] == "venge");
        Assert.InRange(hit / plain, (1 + v) * .6, (1 + v) * 2.2); // o acaso do golpe e do crítico cabem aqui; sem Vingança ficaria perto de 1
        Use(z, p, m, "basic_sword", 1); Assert.Equal(0, p.Venge); // golpe básico não gasta nem cria
    }
    [Fact] public void Muralha_do_Guerreiro_cobre_o_parceiro_ao_lado()
    {
        var (z, w, m) = Hero("warrior"); var b = new Player(2, 2, "B", Character.FromJson(null, "mage")); z.Join(b); (b.X, b.Z) = (w.X + 2, w.Z); b.InvulnT = 0; w.InvulnT = 0;
        double Take() { var t = 0.0; for (int i = 0; i < 40; i++) { b.Hp = b.C.MaxHp; w.Hp = w.C.MaxHp; var h = b.Hp; Hurt(z, b, m, 20); t += h - b.Hp; } return t / 40; }
        var open = Take(); w.Buffs["wall"] = 1e9; var covered = Take(); Assert.InRange(covered / open, .5, .72); Assert.True(w.Hp < w.C.MaxHp);
        w.X += 40; Assert.InRange(Take() / open, .9, 1.1); // longe, não cobre
    }
    [Fact] public void Arqueiro_parado_e_de_longe_fere_mais()
    {
        var (z, p, m) = Hero("archer", 3); p.MovedAt = 1e9; var near = Use(z, p, m, "piercing_arrow", 60);
        (z, p, m) = Hero("archer", 35); p.MovedAt = 1e9; var far = Use(z, p, m, "piercing_arrow", 60); Assert.InRange(far / near, 1.1, 1.32);
        (z, p, m) = Hero("archer", 3); var steady = Use(z, p, m, "piercing_arrow", 60); Assert.True(steady > near * 1.3, $"{steady / near}"); // crítico certo + 25%
    }
    [Fact] public void Salto_do_Arqueiro_deixa_armadilha_que_prende_e_expoe()
    {
        var (z, p, m) = Hero("archer", 30); var (tx, tz) = (p.X, p.Z); p.Ev.Clear(); z.Handle(p, new CastCmd("evasive_leap", 0)); Assert.Single(p.Traps); Assert.Contains(p.Ev, e => (string)e[0] == "trap");
        p.X += 20; m.StunT = 0; var hp = m.Hp; z.Tick(.1); Assert.Single(p.Traps); Assert.Equal(hp, m.Hp); // ninguém pisou
        m.X = tx + 1; m.Z = tz; m.State = 2; p.Ev.Clear(); z.Tick(.1); Assert.Empty(p.Traps); Assert.True(m.Hp < hp); Assert.True(m.StunT >= 2); Assert.True(m.Fx.ContainsKey("expose"));
        for (int i = 0; i < 3; i++) { p.Ready.Clear(); p.Mp = 100; z.Handle(p, new CastCmd("evasive_leap", 0)); } Assert.Equal(Zone.TrapMax, p.Traps.Count);
    }
    [Fact] public void Mago_arma_a_sobrecarga_com_tres_elementos_e_o_circulo_fortalece()
    {
        var (z, p, m) = Hero("mage"); var plain = Use(z, p, m, "meteor", 40); Use(z, p, m, "meteor", 1); Use(z, p, m, "wave", 1); Assert.False(p.Buffs.ContainsKey("sobrecarga")); Use(z, p, m, "meteor", 1); Assert.False(p.Buffs.ContainsKey("sobrecarga")); // repetir não conta
        Use(z, p, m, "quake", 1); Assert.True(p.Buffs["sobrecarga"] > 0); var over = Use(z, p, m, "meteor", 1); Assert.False(p.Buffs.ContainsKey("sobrecarga")); Assert.InRange(over / plain, Zone.OverMul * .6, Zone.OverMul * 2.2);
        (z, p, m) = Hero("mage"); var b = new Player(2, 2, "B", Character.FromJson(null, "warrior")); z.Join(b); (b.X, b.Z) = (p.X + 2, p.Z); p.Mp = 100; z.Handle(p, new CastCmd("shield", 0)); z.Tick(.1);
        Assert.Equal(Zone.CircleOwn, p.CircleMul); Assert.Equal(Zone.CircleAlly, b.CircleMul); Assert.True(p.Buffs["circulo"] > 0); p.X += 30; z.Tick(.1); Assert.Equal(1, p.CircleMul);
    }
    [Fact] public void Mago_das_Trevas_paga_com_vida_e_a_maldicao_salta()
    {
        var (z, p, m) = Hero("dark_mage"); p.Mp = 0; p.Hp = p.C.MaxHp; p.Ev.Clear(); z.Handle(p, new CastCmd("shadow_nova", 0)); Assert.Single(p.Windows); Assert.True(p.Hp < p.C.MaxHp); Assert.Contains(p.Ev, e => (string)e[0] == "sign" && (string)e[1] == "blood");
        p.Windows.Clear(); p.Ready.Clear(); p.Mp = 0; p.Hp = p.C.MaxHp * .22; var hp = p.Hp; z.Handle(p, new CastCmd("shadow_nova", 0)); Assert.Empty(p.Windows); Assert.Equal(hp, p.Hp); // com pouca vida, recusa
        (z, p, m) = Hero("dark_mage"); var o = z.Mobs.First(q => q != m && q.S.Id == "orc"); o.Hp = o.MaxHp = 1e6; o.X = m.X + 4; o.Z = m.Z; o.State = 2; typeof(Zone).GetMethod("Mark", Priv)!.Invoke(z, [p, m, "curse", 1.0]);
        var before = o.Hp; typeof(Zone).GetMethod("Die", Priv)!.Invoke(z, [m]); Assert.True(o.Fx.ContainsKey("curse")); Assert.True(o.Hp < before);
    }
    [Fact] public void Exercito_do_Mago_das_Trevas_tem_funcoes_e_protege_o_dono()
    {
        var (z, p, m) = Hero("dark_mage"); p.Mp = 100; m.StunT = 0; z.Handle(p, new CastCmd("raise_dead", 0)); Assert.True(z.ArmyUp(p));
        var hits = new List<double>(); for (int i = 0; i < 9; i++) { var hp = m.Hp; m.Fx.Clear(); m.SlowT = 0; z.Handle(p, new HitCmd([m.Id])); hits.Add(hp - m.Hp); for (int k = 0; k < 2; k++) z.Tick(.1); m.X = m.HomeX; m.Z = m.HomeZ; m.State = 2;
            if (i % 3 == 0) Assert.True(m.SlowT > 0, "guardião deixa lento"); if (i % 3 == 1) Assert.True(m.Fx.ContainsKey("curse"), "ceifador amaldiçoa"); if (i % 3 == 2) Assert.True(m.Fx.ContainsKey("weak"), "arqueiro enfraquece"); }
        Assert.True(hits.All(h => h > 0)); Assert.True(p.Buffs["exercito"] > 0);
        // com o exército de pé o mago leva 20% menos
        double Take(Zone zz, Player q, Mob mm) { q.InvulnT = 0; var t = 0.0; for (int i = 0; i < 60; i++) { q.Hp = q.C.MaxHp; var h = q.Hp; typeof(Zone).GetMethod("Hurt", Priv)!.Invoke(zz, [q, mm, 20.0, "golpe"]); t += h - q.Hp; } return t / 60; }
        m.Fx.Clear(); var with = Take(z, p, m); var (z2, p2, m2) = Hero("dark_mage"); var without = Take(z2, p2, m2); Assert.InRange(with / without, .72, .88);
        (z, p, m) = Hero("warrior"); Assert.False(z.ArmyUp(p));
    }
    [Fact] public void Mago_recebe_qual_elemento_acendeu()
    {
        // v163: o aviso leva o elemento, para a tela acender a brasa da cor certa
        var (z, p, m) = Hero("mage"); p.Ev.Clear(); Use(z, p, m, "meteor", 1); var e1 = p.Ev.Last(e => (string)e[0] == "sign" && (string)e[1] == "elem"); Assert.Equal(1, Convert.ToInt32(e1[2])); Assert.Equal(Data.ElemOf("meteor", null), (string)e1[4]);
        p.Ev.Clear(); Use(z, p, m, "wave", 1); var e2 = p.Ev.Last(e => (string)e[0] == "sign" && (string)e[1] == "elem"); Assert.Equal(2, Convert.ToInt32(e2[2])); Assert.Equal(Data.ElemOf("wave", null), (string)e2[4]); Assert.NotEqual((string)e1[4], (string)e2[4]);
    }
    [Fact] public void Cair_zera_a_vinganca_e_as_brasas()
    {
        var wound = typeof(Zone).GetMethod("Wound", System.Reflection.BindingFlags.NonPublic | System.Reflection.BindingFlags.Instance)!;
        var (z, w, mob) = Hero("warrior"); w.Venge = .8; w.Buffs["vinganca"] = z.Now + 10; w.InvulnT = 0; wound.Invoke(z, [w, 1e9, mob, "golpe"]); Assert.True(w.Dead); Assert.Equal(0, w.Venge); Assert.False(w.Buffs.ContainsKey("vinganca"));
        var (z2, m, mob2) = Hero("mage"); Use(z2, m, mob2, "meteor", 1); Assert.NotEmpty(m.Elems); m.InvulnT = 0; wound.Invoke(z2, [m, 1e9, mob2, "golpe"]); Assert.True(m.Dead); Assert.Empty(m.Elems);
    }
    [Fact] public void Os_outros_recebem_a_marca_do_que_esta_aceso()
    {
        // v165: junto com a posição de cada jogador vai uma marca curta (calor, elementos, exército). Sem nada aceso a linha vai sem o campo.
        var (z, w, _) = Hero("warrior"); Assert.Null(z.Lit(w)); w.Venge = .5; w.VengeAt = z.Now; Assert.Equal("h5", z.Lit(w)); w.VengeAt = z.Now - 11; Assert.Null(z.Lit(w)); w.VengeAt = z.Now; w.Dead = true; Assert.Null(z.Lit(w));
        var (z2, m, mob) = Hero("mage"); Use(z2, m, mob, "meteor", 1); Use(z2, m, mob, "wave", 1); Assert.Equal("e" + Data.ElemOf("meteor", null) + "," + Data.ElemOf("wave", null), z2.Lit(m)); m.Buffs["sobrecarga"] = z2.Now + 5; Assert.Equal("o", z2.Lit(m));
        var (z3, d, _) = Hero("dark_mage"); Assert.Null(z3.Lit(d)); d.Buffs["exercito"] = z3.Now + 1; Assert.Equal("a", z3.Lit(d));
        // na foto de quem está perto: 6 campos sem marca, 7 com
        var c2 = Character.FromJson(null, "warrior"); c2.Level = 30; var o = new Player(2, 2, "Outro", c2); z3.Join(o); (o.X, o.Z) = (d.X + 2, d.Z); z3.Tick(.1);
        System.Text.Json.JsonElement RowOf(Player who, int id) => System.Text.Json.JsonSerializer.SerializeToElement(z3.View(who)).GetProperty("p").EnumerateArray().First(r => r[0].GetInt32() == id);
        Assert.Equal(7, RowOf(o, d.Id).GetArrayLength()); Assert.Equal("a", RowOf(o, d.Id)[6].GetString()); Assert.Equal(6, RowOf(d, o.Id).GetArrayLength());
    }
}
