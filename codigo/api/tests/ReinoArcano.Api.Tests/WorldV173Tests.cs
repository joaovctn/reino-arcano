using ReinoArcano.Api.World;
using Xunit;

namespace ReinoArcano.Api.Tests;

// v173: "variações com cara própria". O aviso de lançamento ("cast") que os OUTROS jogadores recebem ganhou um campo curto no fim:
// o id do molde de maestria que vale para aquela técnica, para a tela deles desenhar o mesmo traço. Nenhuma regra de dano muda aqui.
// O que se prova: o campo sai da ficha e da tabela do servidor (nunca do pedido do cliente), só quando a variação VALE, e é sempre um dos 12 ids.
public class WorldV173Tests
{
    private static Player Add(Zone z, int id, string cls, double x, double zz) { var c = Character.FromJson(null, cls); c.Level = 30; var p = new Player(id, id, "Heroi" + id, c); z.Join(p); p.Hp = c.MaxHp; foreach (var k in Data.Skills.Keys) c.Uses[k] = 1_000_000; p.InvulnT = 0; p.X = p.LX = x; p.Z = p.LZ = zz; return p; }
    private static object[] CastSeen(Zone z, Player who, Player seer, string skill) { seer.Ev.Clear(); who.Ready.Clear(); who.Windows.Clear(); who.Mp = 100; who.StunT = 0; z.Handle(who, new CastCmd(skill, 0)); return seer.Ev.Last(e => (string)e[0] == "cast" && (int)e[1] == who.Id); }
    private static (Zone Z, Player A, Player B) Two(string cls = "warrior") { var z = new Zone(7) { SkyFixed = "clear" }; foreach (var o in z.Mobs) { o.Hp = 0; o.RespawnT = 1e9; } return (z, Add(z, 1, cls, 98, 24), Add(z, 2, "archer", 100, 24)); }

    [Fact] public void Quem_esta_perto_recebe_o_molde_que_vale_para_a_tecnica()
    {
        var (z, a, b) = Two(); a.C.Stance = "sword_1h"; a.C.Mst["sword_1h"] = Data.MstTotal(15); a.C.MstPick["sword_1h:15"] = "a";
        var ev = CastSeen(z, a, b, "heavy_cleave"); Assert.Equal(7, ev.Length); Assert.Equal("heavy_cleave", ev[2]); Assert.Equal("peso", ev[6]);
        a.C.MstPick["sword_1h:15"] = "b"; Assert.Equal("cadencia", CastSeen(z, a, b, "heavy_cleave")[6]);
        Assert.Equal("", CastSeen(z, a, b, "whirlwind")[6]); // outra técnica do mesmo herói: sem variação, campo vazio
        Assert.False(a.Ev.Any(e => (string)e[0] == "cast"), "quem lança não recebe o próprio aviso: a tela dele já sabe");
    }

    [Fact] public void Sem_o_nivel_sem_a_arma_ou_sem_escolha_o_campo_vai_vazio()
    {
        var (z, a, b) = Two(); a.C.Stance = "sword_1h"; a.C.Mst["sword_1h"] = Data.MstTotal(14); a.C.MstPick["sword_1h:15"] = "a";
        Assert.Equal("", CastSeen(z, a, b, "heavy_cleave")[6]); // escolha gravada, mas abaixo do marco
        a.C.Mst["sword_1h"] = Data.MstTotal(15); Assert.Equal("peso", CastSeen(z, a, b, "heavy_cleave")[6]);
        a.C.Stance = "axe_2h"; Assert.Equal("", CastSeen(z, a, b, "heavy_cleave")[6]); // a variação é daquele tipo de arma: com outro na mão não vale (nem aparece)
        a.C.Stance = "sword_1h"; a.C.MstPick.Clear(); Assert.Equal("", CastSeen(z, a, b, "heavy_cleave")[6]);
    }

    [Fact] public void O_campo_e_sempre_um_dos_moldes_da_tabela_e_bate_com_a_regra_aplicada()
    {
        // todo par (arma, marco, opção) da tabela: o que vai no aviso é exatamente o molde que Tuned aplica
        foreach (var v in Data.MstVars)
            foreach (var key in new[] { "a", "b" })
            {
                var arm = Data.Arms[v.Arm]; var c = Character.FromJson(null, arm.Cls); c.Stance = v.Arm; c.Mst[v.Arm] = Data.MstTotal(v.At); c.MstPick[v.Arm + ":" + v.At] = key;
                var p = new Player(9, 9, "x", c); var id = Zone.CastTrait(p, v.Skill); Assert.Equal(key == "a" ? v.A : v.B, id); Assert.True(Data.MstMods.ContainsKey(id)); Assert.Same(Data.MstMods[id], Data.MstModOf(c, v.Skill));
                Assert.InRange(id.Length, 1, 12); // campo curto: cabe em poucos bytes por lançamento
            }
        Assert.Equal(12, Data.MstMods.Count);
    }

    [Fact] public void O_cliente_nao_escolhe_o_traco_nem_forjando_a_escolha()
    {
        var (z, a, b) = Two(); a.C.Stance = "sword_1h"; a.C.Mst["sword_1h"] = Data.MstTotal(15);
        // pedido de escolha forjado (opção que não existe, marco de outra arma, texto comprido): nada entra na ficha e o aviso segue vazio
        a.FoughtT = -99; z.Handle(a, new ActCmd("mst", ["pick", "sword_1h", "15", "peso"])); z.Handle(a, new ActCmd("mst", ["pick", "sword_1h", "15", "<b>x</b>"])); z.Handle(a, new ActCmd("mst", ["pick", "hammer", "15", "a"])); z.Handle(a, new ActCmd("mst", ["pick", "sword_1h", "30", "a"]));
        Assert.Empty(a.C.MstPick); Assert.Equal("", CastSeen(z, a, b, "heavy_cleave")[6]);
        // o pedido de lançar só leva técnica e direção: não há por onde mandar o traço
        Assert.Equal(2, typeof(CastCmd).GetConstructors().Single().GetParameters().Length);
        // escolha legítima: aí sim aparece, e é a do servidor
        z.Handle(a, new ActCmd("mst", ["pick", "sword_1h", "15", "a"])); Assert.Equal("a", a.C.MstPick["sword_1h:15"]); Assert.Equal("peso", CastSeen(z, a, b, "heavy_cleave")[6]);
    }

    [Fact] public void Longe_ninguem_recebe_e_a_sequencia_continua_avisada_uma_vez_por_fechamento()
    {
        var (z, a, b) = Two(); b.X = b.LX = 900; b.Z = b.LZ = 900; a.C.Stance = "sword_1h"; a.C.Mst["sword_1h"] = Data.MstTotal(15); a.C.MstPick["sword_1h:15"] = "a";
        b.Ev.Clear(); a.Ready.Clear(); a.Mp = 100; z.Handle(a, new CastCmd("heavy_cleave", 0)); Assert.False(b.Ev.Any(e => (string)e[0] == "cast"));
        // a tela (feel.js) se apoia neste aviso para dar cara à sequência: um "sign chain" por fechamento, com o id da sequência
        var m = z.Mobs.First(o => o.S.Id == "orc"); m.RespawnT = 0; m.X = m.HomeX; m.Z = m.HomeZ; m.MaxHp = m.Hp = 1e7; m.StunT = 999; a.X = a.LX = m.X + 3; a.Z = a.LZ = m.Z; a.InvulnT = 999; a.MovedAt = 1e9; z.Tick(.5); m.StunT = 999; m.ChainOf = null;
        void Go(string s) { a.Ready.Clear(); a.Windows.Clear(); a.Mp = 100; z.Handle(a, new CastCmd(s, 0)); z.Handle(a, new HitCmd([m.Id])); m.X = m.HomeX; m.Z = m.HomeZ; m.Aura = null; }
        a.Ev.Clear(); Go("seismic_slam"); Go("heavy_cleave"); var told = a.Ev.Where(e => (string)e[0] == "sign" && (string)e[1] == "chain").ToList();
        Assert.True(told.Count == 1, "avisos de sequência: " + told.Count); Assert.Equal("esmagar", told[0][4]); Assert.Equal(a.Id, told[0][3]); Assert.Equal(m.Id, told[0][2]);
    }
}
