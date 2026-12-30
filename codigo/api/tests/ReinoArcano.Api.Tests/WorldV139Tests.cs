using ReinoArcano.Api.World;
using Xunit;

namespace ReinoArcano.Api.Tests;

// v139: golpe combinado (um prepara, o outro fecha) e elo da dupla com técnica conjunta.
public class WorldV139Tests
{
    private static (Zone Z, Player A, Player B, Mob M) Duo(string ca = "mage", string cb = "mage")
    {
        var z = new Zone(7) { SkyFixed = "clear" }; var c1 = Character.FromJson(null, ca); var c2 = Character.FromJson(null, cb); c1.Level = c2.Level = 20; var a = new Player(1, 1, "Ana", c1); var b = new Player(2, 2, "Beto", c2); z.Join(a); z.Join(b); a.InvulnT = b.InvulnT = 99; a.BondAt = b.BondAt = 1e9;
        var m = z.Mobs.First(q => q.S.Id == "orc"); foreach (var o in z.Mobs) if (o != m) o.Hp = 0;
        m.MaxHp = m.Hp = 1e7; m.State = 2; (a.X, a.Z) = (m.X + 3, m.Z); (b.X, b.Z) = (m.X - 3, m.Z); return (z, a, b, m);
    }
    private static List<object[]> Use(Zone z, Player p, Mob m, string skill)
    {
        p.Ready.Clear(); p.Mp = 100; p.Ev.Clear(); z.Handle(p, new CastCmd(skill, 0)); z.Handle(p, new HitCmd([m.Id])); return p.Ev.Where(e => (string)e[0] is "duo" or "react").ToList();
    }
    [Fact] public void Fechar_a_reacao_que_o_outro_preparou_e_golpe_combinado()
    {
        var (z, a, b, m) = Duo(); Use(z, a, m, "meteor"); var hp = m.Hp; var ev = Use(z, b, m, "tornado"); var duo = hp - m.Hp;
        Assert.Contains(ev, e => (string)e[0] == "duo" && (int)e[2] == a.Id && (int)e[3] == b.Id); Assert.Equal(Zone.BondDuo, a.BondV); Assert.Equal(Zone.BondDuo, b.BondV);
        // sozinho, a mesma dupla de magias não é golpe combinado e não enche o elo
        (z, a, b, m) = Duo(); Use(z, a, m, "meteor"); Assert.False(Use(z, a, m, "tornado").Any(e => (string)e[0] == "duo")); Assert.Equal(0, a.BondV);
        Assert.True(duo > 0);
    }
    [Fact] public void Bater_no_mesmo_monstro_enche_o_elo_e_sozinho_nao()
    {
        var (z, a, b, m) = Duo(); for (int i = 0; i < 10; i++) { Use(z, a, m, "slash"); Use(z, b, m, "slash"); z.Tick(.5); }
        Assert.InRange(a.BondV, 3, 12); Assert.InRange(b.BondV, 3, 12);
        (z, a, b, m) = Duo(); for (int i = 0; i < 10; i++) { Use(z, a, m, "slash"); z.Tick(.5); } Assert.Equal(0, a.BondV);
    }
    [Fact] public void Tecnica_conjunta_exige_os_dois_cheios_e_perto()
    {
        var (z, a, b, m) = Duo("warrior", "dark_mage"); a.BondV = Zone.BondMax; z.Handle(a, new ActCmd("elo", [])); Assert.Equal(Zone.BondMax, a.BondV); // o parceiro ainda não encheu
        b.BondV = Zone.BondMax; b.X = m.X + 60; z.Handle(a, new ActCmd("elo", [])); Assert.Equal(Zone.BondMax, a.BondV); // longe
        b.X = m.X - 3; z.Tick(.1); var told = a.Ev.Last(e => (string)e[0] == "bond"); Assert.Equal(b.Id, (int)told[2]); Assert.Equal("abismo", (string)told[4]);
        m.State = 2; a.Hp = 1; var hp = m.Hp; a.Ev.Clear(); z.Handle(a, new ActCmd("elo", []));
        Assert.Equal(0, a.BondV); Assert.Equal(0, b.BondV); Assert.True(hp - m.Hp >= (a.C.Atk + b.C.Atk) * Zone.BondMult * .5, $"dano {hp - m.Hp}"); Assert.True(a.Hp > 1); Assert.True(m.StunT >= 2); Assert.True(m.Fx.ContainsKey("curse"));
        Assert.Contains(a.Ev, e => (string)e[0] == "elo" && (string)e[1] == "abismo");
    }
    [Fact] public void Todo_par_de_classes_tem_tecnica_e_levantar_enche_o_elo()
    {
        string[] cls = ["warrior", "archer", "mage", "dark_mage"]; foreach (var x in cls) foreach (var y in cls) Assert.Equal(Zone.BondOf(x, y).Id, Zone.BondOf(y, x).Id); Assert.Equal(10, Zone.Bonds.Select(x => x.Id).Distinct().Count());
        var (z, a, b, m) = Duo(); m.Hp = 0; b.Dead = true; b.Hp = 0; (b.X, b.Z) = (a.X + 2, a.Z); z.Handle(a, new ActCmd("lift", [b.Id.ToString(), "1"])); for (var t = 0.0; t < 3.3; t += .1) z.Tick(.1);
        Assert.False(b.Dead); Assert.InRange(a.BondV, Zone.BondLift - 1, Zone.BondLift + 1); Assert.InRange(b.BondV, Zone.BondLift - 1, Zone.BondLift + 1);
    }
    private static void Hurt(Zone z, Player p, Mob m) => typeof(Zone).GetMethod("Hurt", System.Reflection.BindingFlags.NonPublic | System.Reflection.BindingFlags.Instance)!.Invoke(z, [p, m, 20.0, "golpe"]);
    [Fact] public void Esquiva_no_ultimo_instante_devolve_o_folego_e_da_criticos()
    {
        var (z, a, b, m) = Duo(); a.InvulnT = 0; a.Stam = 60; z.Handle(a, new ActCmd("dodge", [])); Assert.Equal(35, a.Stam); a.Ev.Clear(); var hp = a.Hp; Hurt(z, a, m);
        Assert.Equal(hp, a.Hp); Assert.Equal(60, a.Stam); Assert.Contains(a.Ev, e => (string)e[0] == "slip" && (int)e[1] == a.Id); Assert.True(a.Buffs["perfeita"] > 0);
        a.Ev.Clear(); Hurt(z, a, m); Assert.False(a.Ev.Any(e => (string)e[0] == "slip")); // um golpe por esquiva
        // rolar cedo demais não conta
        (z, a, b, m) = Duo(); a.InvulnT = 0; z.Handle(a, new ActCmd("dodge", [])); a.DodgeAt -= 1; a.Ev.Clear(); Hurt(z, a, m); Assert.False(a.Ev.Any(e => (string)e[0] == "slip"));
    }
    [Fact] public void Marca_chega_ao_parceiro_ao_lado_mesmo_sem_grupo()
    {
        var (z, a, b, m) = Duo(); b.Ev.Clear(); z.Handle(a, new ActCmd("ping", ["3", "0", "0", m.Id.ToString()])); Assert.Contains(b.Ev, e => (string)e[0] == "ping" && (int)e[6] == m.Id);
        (z, a, b, m) = Duo(); b.X = m.X + 200; b.Ev.Clear(); z.Handle(a, new ActCmd("ping", ["3", "0", "0", m.Id.ToString()])); Assert.False(b.Ev.Any(e => (string)e[0] == "ping"));
    }
}
