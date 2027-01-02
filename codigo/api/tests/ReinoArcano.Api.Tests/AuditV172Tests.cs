using ReinoArcano.Api.World;
using Xunit;

namespace ReinoArcano.Api.Tests;

// Regressões da auditoria independente v125–v172 (atomicidade de Gift/Arena/Abismo, Ilhas do Céu em Revive/Camp, CanLift, mute em ping e Forget).
public class AuditV172Tests
{
    private static Zone World()
    {
        var z = new Zone(172) { SkyFixed = "clear", Day = 200 };
        foreach (var m in z.Mobs) m.Hp = 0;
        return z;
    }

    [Fact]
    public void Gift_online_salva_remetente_e_destinatario_em_lote_unico_e_bloqueia_silenciado()
    {
        var z = World();
        var a = new Player(1, 1, "Ana", Character.FromJson(null, "warrior")); a.C.Gold = 500;
        var b = new Player(2, 2, "Beto", Character.FromJson(null, "mage")); b.C.Gold = 100;
        z.Join(a); z.Join(b);
        z.Docs.Friends[1] = new() { [2] = "Beto" }; z.Docs.Friends[2] = new() { [1] = "Ana" };

        var deals = new List<Player[]>();
        z.Deal += ps => deals.Add(ps);

        // payload inválido não deve poluir Docs.Mail com caixa vazia
        z.Handle(a, new ActCmd("gift", ["2", "gold:-50"]));
        Assert.False(z.Docs.Mail.ContainsKey(2));
        Assert.Empty(deals);

        // envio válido para amigo online deve liquidar os dois jogadores no mesmo lote atômico
        z.Handle(a, new ActCmd("gift", ["2", "gold:200"]));
        Assert.Equal(300, a.C.Gold);
        Assert.Equal(300, b.C.Gold);
        var batch = Assert.Single(deals);
        Assert.Contains(a, batch);
        Assert.Contains(b, batch);

        // destinatário silenciou o remetente: presente bloqueado
        deals.Clear();
        z.Docs.Muted[2] = new() { [1] = "Ana" };
        z.Handle(a, new ActCmd("gift", ["2", "gold:50"]));
        Assert.Equal(300, a.C.Gold);
        Assert.Equal(300, b.C.Gold);
        Assert.Empty(deals);
    }

    [Fact]
    public void ReviveNear_nas_Ilhas_do_Ceu_nunca_renasce_no_vazio()
    {
        var z = World();
        var a = new Player(1, 1, "Ana", Character.FromJson(null, "warrior"));
        a.C.Level = 40; a.C.Gold = 5000;
        z.Join(a);
        // Ilha isolada sem ponte (Isles[7]: 1425, -1420, raio 16): a 45–87 m ao redor pode cair no vazio ou tocar outra ilha
        var isle = Data.Isles[7];
        (a.X, a.Z) = (isle.X, isle.Z);
        a.Dead = true; a.Hp = 0;

        z.Handle(a, new RespawnCmd(true));
        if (!a.Dead)
            Assert.True(Data.OnSky(a.X, a.Z), $"ReviveNear colocou o jogador fora de uma ilha: ({a.X}, {a.Z})");
        else
            Assert.Equal(5000, a.C.Gold);

        // Em ponto isolado no céu onde nenhum anel toca ilha, não deve renascer nem cobrar ouro
        var b = new Player(2, 2, "Beto", Character.FromJson(null, "mage"));
        b.C.Level = 40; b.C.Gold = 5000;
        z.Join(b);
        (b.X, b.Z) = (2400, -2400);
        b.Dead = true; b.Hp = 0;
        z.Handle(b, new RespawnCmd(true));
        Assert.True(b.Dead);
        Assert.Equal(5000, b.C.Gold);
    }

    [Fact]
    public void Fogueira_bloqueia_voo_e_borda_da_ilha_nao_joga_no_vazio()
    {
        var z = World();
        var a = new Player(1, 1, "Ana", Character.FromJson(null, "archer"));
        z.Join(a);
        a.HurtT = 99; a.FoughtT = -99;

        // voando no ar não pode acender fogueira
        (a.X, a.Z) = (0, 200);
        a.SoarAt = z.Now + 10;
        z.Handle(a, new ActCmd("camp", ["light"]));
        Assert.True(a.CampUntil <= z.Now);

        // na borda leste de uma ilha do céu: acende dentro da ilha e renascer nela não empurra +1.6 para o vazio
        a.SoarAt = 0;
        var isle = Data.Isles[1]; // (1356, -1322, R=38), fora do cais seguro
        (a.X, a.Z) = (isle.X + isle.R - 0.4, isle.Z);
        Assert.True(Data.OnSky(a.X, a.Z));
        Assert.False(Data.OnSky(a.X + 1.6, a.Z));
        z.Handle(a, new ActCmd("camp", ["light"]));
        Assert.True(a.CampUntil > z.Now);

        a.Dead = true; a.Hp = 0;
        z.Handle(a, new ActCmd("camp", ["back"]));
        Assert.False(a.Dead);
        Assert.True(Data.OnSky(a.X, a.Z), $"CampBackTo jogou fora da ilha: ({a.X}, {a.Z})");
    }

    [Fact]
    public void Levantar_parceiro_bloqueia_atordoado_montado_e_desconectado()
    {
        var z = World();
        var a = new Player(1, 1, "Ana", Character.FromJson(null, "warrior"));
        var b = new Player(2, 2, "Beto", Character.FromJson(null, "archer"));
        z.Join(a); z.Join(b);
        (a.X, a.Z) = (0, 200); (b.X, b.Z) = (2, 200);
        b.Dead = true; b.Hp = 0;

        a.StunT = 2;
        z.Handle(a, new ActCmd("lift", [b.Id.ToString(), "1"]));
        Assert.Equal(0, a.Lifting);

        a.StunT = 0; a.Mounted = true;
        z.Handle(a, new ActCmd("lift", [b.Id.ToString(), "1"]));
        Assert.Equal(0, a.Lifting);

        a.Mounted = false; a.AwayAt = z.Now + 10;
        z.Handle(a, new ActCmd("lift", [b.Id.ToString(), "1"]));
        Assert.Equal(0, a.Lifting);
    }

    [Fact]
    public void Arena_Pay_grava_Docs_atomicamente_via_Deal()
    {
        var z = World();
        var a = new Player(1, 1, "Ana", Character.FromJson(null, "warrior"));
        var b = new Player(2, 2, "Beto", Character.FromJson(null, "mage"));
        a.C.Level = b.C.Level = 15;
        z.Join(a); z.Join(b);

        var deals = new List<Player[]>();
        z.Deal += ps => deals.Add(ps);

        z.Handle(a, new ActCmd("arena", ["ask", b.Id.ToString()]));
        z.Handle(b, new ActCmd("arena", ["accept", a.Id.ToString()]));
        Assert.NotEqual(0, a.Inst);

        var matchOf = typeof(Zone).GetMethod("MatchOf", System.Reflection.BindingFlags.NonPublic | System.Reflection.BindingFlags.Instance)!;
        for (int i = 0; i < 4000 && a.Inst != 0; i++)
        {
            if (matchOf.Invoke(z, [a]) is Match { State: 1 }) { b.Hp = 0; b.Dead = true; a.Hp = a.C.MaxHp; }
            z.Tick(.05);
        }

        Assert.Equal(0, a.Inst);
        Assert.Contains(deals, batch => batch.Contains(a) && batch.Contains(b));
        Assert.True(z.Docs.Foes.ContainsKey("1>2"));
    }

    [Fact]
    public void Ping_fora_de_grupo_respeita_silenciados_e_Forget_limpa_Docs_Foes()
    {
        var z = World();
        var a = new Player(1, 1, "Ana", Character.FromJson(null, "warrior"));
        var b = new Player(2, 2, "Beto", Character.FromJson(null, "archer"));
        z.Join(a); z.Join(b);
        (a.X, a.Z) = (0, 200); (b.X, b.Z) = (10, 200);

        z.Docs.Muted[2] = new() { [1] = "Ana" };
        b.Ev.Clear();
        z.Handle(a, new ActCmd("ping", ["0", "5", "200", "0"]));
        Assert.DoesNotContain(b.Ev, e => (string)e[0] == "ping");

        z.Docs.Foes["1>2"] = 2;
        z.Docs.Foes["2>3"] = 1;
        z.Forget(1);
        Assert.False(z.Docs.Foes.ContainsKey("1>2"));
        Assert.True(z.Docs.Foes.ContainsKey("2>3"));
    }

    [Fact]
    public void Bastao_do_Abismo_consumido_persiste_via_Deal()
    {
        var z = World();
        var a = new Player(1, 1, "Ana", Character.FromJson(null, "mage"));
        a.C.Level = 15;
        z.Join(a);
        (a.X, a.Z) = (0, 14);
        z.Tick(.1);
        z.Docs.Friends[1] = new() { [9] = "Beto" };
        z.Docs.Friends[9] = new() { [1] = "Ana" };
        z.Docs.Batons[9] = new Baton { Acc = 9, Name = "Beto", Floor = 5, Day = z.Day };

        var deals = new List<Player[]>();
        z.Deal += ps => deals.Add(ps);

        z.Handle(a, new ActCmd("crypt", ["enter", "abismo:r"]));
        Assert.NotEqual(0, a.Inst);
        Assert.False(z.Docs.Batons.ContainsKey(9));
        Assert.Contains(deals, batch => batch.Contains(a));
    }
}
