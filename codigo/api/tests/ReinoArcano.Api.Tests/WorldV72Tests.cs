using ReinoArcano.Api.World;
using Xunit;

namespace ReinoArcano.Api.Tests;

public class WorldV72Tests
{
    static Player Hero(Zone z, int id, string cls, int lv = 10) { var c = Character.FromJson(null, cls); c.Level = lv; var p = new Player(id, id, "H" + id, c); z.Join(p); return p; }
    static void Run(Zone z, double s) { for (double t = 0; t < s; t += .1) z.Tick(.1); }

    [Fact]
    public void Cair_sozinho_nao_zera_o_chefe()
    {
        var z = new Zone(3); var p = Hero(z, 1, "warrior"); z.Handle(p, new ActCmd("crypt", ["enter", "cripta"])); Assert.NotEqual(0, p.Inst);
        var boss = z.Mobs.First(m => m.Inst == p.Inst && m.Boss); boss.Hp = boss.MaxHp * .4; boss.Phase = 3; boss.State = 2; boss.Threat[1] = 50; p.X = boss.X + 2; p.Z = boss.Z; p.Hp = 0; p.Dead = true;
        Run(z, 40); Assert.InRange(boss.Hp / boss.MaxHp, .69, .71); // recupera metade do que perdeu, e para aí
        z.Handle(p, new RespawnCmd()); Run(z, 30); Assert.InRange(boss.Hp / boss.MaxHp, .69, .71);
    }
    [Fact]
    public void Fora_da_masmorra_o_monstro_recupera_tudo()
    {
        var z = new Zone(3); var p = Hero(z, 1, "warrior"); var m = z.Mobs.First(m => m.S.Id == "wolf"); p.X = m.X + 30; p.Z = m.Z; p.Dead = true; p.Hp = 0; m.Hp = m.MaxHp * .3; m.State = 2; m.Threat[1] = 5; Run(z, 60); Assert.Equal(m.MaxHp, m.Hp);
    }
    [Fact]
    public void Cura_do_Mago_alcanca_o_grupo_perto()
    {
        var z = new Zone(1); var a = Hero(z, 1, "mage"); var b = Hero(z, 2, "warrior"); var far = Hero(z, 3, "archer"); z.Handle(a, new ActCmd("party", ["invite", "2"])); z.Handle(b, new ActCmd("party", ["accept", "1"])); Assert.NotNull(b.Party);
        a.Hp = a.C.MaxHp * .3; b.Hp = b.C.MaxHp * .3; far.Hp = far.C.MaxHp * .3; b.X = a.X + 5; b.Z = a.Z; z.Handle(a, new CastCmd("heal", 0));
        Assert.InRange(a.Hp / a.C.MaxHp, .57, .59); Assert.InRange(b.Hp / b.C.MaxHp, .48, .51); Assert.Equal(.3, far.Hp / far.C.MaxHp, 3); // quem não é do grupo não recebe
        var hp = a.Hp; z.Handle(a, new CastCmd("heal", 0)); Assert.Equal(hp, a.Hp); // recarga é do servidor
    }
    [Fact]
    public void Escudo_do_Mago_corta_o_dano_e_acaba()
    {
        double Taken(bool ward) { var z = new Zone(5); var p = Hero(z, 1, "mage"); z.Handle(p, new ActCmd("crypt", ["enter", "cripta"])); Run(z, 5); var m = z.Mobs.First(m => m.Inst == p.Inst && !m.Boss); foreach (var o in z.Mobs) if (o != m && o.Inst == p.Inst) o.StunT = 99; p.X = m.X + 1; p.Z = m.Z; p.Hp = p.C.MaxHp; if (ward) z.Handle(p, new CastCmd("shield", 0)); m.Threat[1] = 9; var a = p.Hp; Run(z, 2.5); return a - p.Hp; }
        var open = Taken(false); var shut = Taken(true); Assert.True(open > 0); Assert.InRange(shut / open, .35, .65);
    }
}
