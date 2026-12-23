using ReinoArcano.Api.World;
using Xunit;

namespace ReinoArcano.Api.Tests;

// O mundo online sem rede e sem banco: o tempo anda quando o teste manda.
public class WorldZoneTests
{
    private static (Zone Z, Player P) New(string cls = "warrior", int id = 1) { var z = new Zone(7); var p = Add(z, id, cls); return (z, p); }
    private static Player Add(Zone z, int id, string cls = "warrior") { var p = new Player(id, id, "Heroi" + id, Character.FromJson(null, cls)); z.Join(p); return p; }
    private static void Run(Zone z, double sec) { for (double t = 0; t < sec - .001; t += .1) z.Tick(.1); }
    private static Mob Wolf(Zone z) => z.Mobs.First(m => m.S.Id == "wolf" && m.Alive);
    // o teste coloca o herói ao lado do monstro; no jogo ele tem de andar até lá
    private static void Beside(Player p, Mob m) { p.X = m.X + 1.5; p.Z = m.Z; }
    private static bool Got(Player p, string kind) => p.Ev.Any(e => (string)e[0] == kind);

    [Fact]
    public void Andar_vale_mas_teleporte_e_desfeito()
    {
        var (z, p) = New();
        z.Handle(p, new MoveCmd(5, 20, 0)); Assert.Equal(5.0, p.X);
        z.Handle(p, new MoveCmd(400, 400, 0)); Assert.Equal(5.0, p.X); Assert.True(Got(p, "fix"));
        z.Handle(p, new MoveCmd(double.NaN, 0, 0)); Assert.Equal(5.0, p.X);
        for (int i = 0; i < 100; i++) { z.Tick(.1); z.Handle(p, new MoveCmd(p.X + 3, 20, 0)); } // 30 m/s cabe no limite
        Assert.Equal(305.0, Math.Round(p.X));
    }

    [Fact]
    public void Acerto_sem_lancamento_nao_da_dano()
    {
        var (z, p) = New(); var m = Wolf(z); Beside(p, m);
        z.Handle(p, new HitCmd([m.Id])); Assert.Equal(m.MaxHp, m.Hp);
        z.Handle(p, new CastCmd("basic_sword", 0)); z.Handle(p, new HitCmd([m.Id])); Assert.True(m.Hp < m.MaxHp);
        var hp = m.Hp; for (int i = 0; i < 50; i++) z.Handle(p, new HitCmd([m.Id])); Assert.Equal(hp, m.Hp); // repetir a mensagem não repete o dano
    }

    [Fact]
    public void Recarga_mana_classe_e_alcance_sao_do_servidor()
    {
        var (z, p) = New(); var m = Wolf(z); Beside(p, m);
        z.Handle(p, new CastCmd("seismic_slam", 0)); Assert.Equal(65.0, p.Mp);
        z.Handle(p, new CastCmd("seismic_slam", 0)); Assert.Equal(65.0, p.Mp); Assert.True(Got(p, "no"));
        z.Handle(p, new CastCmd("shadow_nova", 0)); Assert.Equal(65.0, p.Mp); // magia de outra classe
        p.X = m.X + 60; z.Handle(p, new HitCmd([m.Id])); Assert.Equal(m.MaxHp, m.Hp); // longe demais
    }

    [Fact]
    public void Matar_da_ouro_xp_e_o_monstro_renasce()
    {
        var (z, p) = New(); var m = Wolf(z); Beside(p, m); Kill(z, p, m);
        Assert.True(p.C.Gold > 0); Assert.True(p.C.Xp > 0); Assert.False(m.Alive);
        Beside(p, m); Run(z, 20); Assert.True(m.Alive); Assert.Equal(m.MaxHp, m.Hp);
    }
    private static void Kill(Zone z, Player p, Mob m)
    {
        for (int i = 0; i < 4000 && m.Alive; i++) { p.Hp = p.C.MaxHp; Beside(p, m); m.StunT = 1; z.Handle(p, new CastCmd("basic_sword", 0)); z.Handle(p, new HitCmd([m.Id])); if (m.Alive) z.Tick(.1); }
        Assert.False(m.Alive);
    }

    [Fact]
    public void Dois_jogadores_no_mesmo_monstro_recebem_os_dois()
    {
        var (z, a) = New(); var b = Add(z, 2); var m = Wolf(z);
        for (int i = 0; i < 200 && m.Alive; i++) foreach (var p in new[] { a, b }) { p.Hp = p.C.MaxHp; Beside(p, m); m.StunT = 1; z.Handle(p, new CastCmd("basic_sword", 0)); z.Handle(p, new HitCmd([m.Id])); if (m.Alive) z.Tick(.1); }
        Assert.True(a.C.Gold > 0); Assert.True(b.C.Gold > 0);
        Assert.True(System.Text.Json.JsonSerializer.Serialize(z.View(a)).Contains("Heroi2")); // um enxerga o outro
    }

    [Fact]
    public void Lobo_provocado_ataca_e_a_cidade_protege()
    {
        var (z, p) = New("mage"); var m = Wolf(z); Run(z, 4); Beside(p, m); Run(z, 3); Assert.Equal(p.C.MaxHp, p.Hp); // passivo: não começa a briga
        m.Threat[p.Id] = 5; Run(z, 6); Assert.True(p.Hp < p.C.MaxHp);
        p.X = 0; p.Z = 0; Run(z, 12); Assert.Equal(p.C.MaxHp, p.Hp); Assert.True(m.State is 0 or 1 or 4);
    }

    [Fact]
    public void Morrer_trava_as_acoes_e_renascer_volta_para_a_cidade()
    {
        var (z, p) = New(); var m = Wolf(z); Run(z, 4); Beside(p, m); p.Hp = 1; m.Threat[p.Id] = 5; Run(z, 6);
        Assert.True(p.Dead); Assert.True(Got(p, "dead"));
        var x = p.X; z.Handle(p, new MoveCmd(p.X + 1, p.Z, 0)); Assert.Equal(x, p.X);
        z.Handle(p, new RespawnCmd()); Assert.False(p.Dead); Assert.Equal(Data.SpawnZ, p.Z); Assert.Equal(p.C.MaxHp, p.Hp);
    }

    [Fact]
    public void Vender_duas_vezes_paga_uma_e_equipar_nao_copia()
    {
        var (z, p) = New(); z.GiveItem(p, "arma_ferro"); var uid = p.C.Bag[0].Uid; p.C.Level = 5;
        z.Handle(p, new EquipCmd(uid)); Assert.Equal(0, p.C.Bag.Count); Assert.Equal(1, p.C.Eq.Count);
        z.Handle(p, new SellCmd(uid)); Assert.Equal(0L, p.C.Gold); // vestido não se vende
        z.Handle(p, new EquipCmd(uid)); Assert.Equal(1, p.C.Bag.Count);
        z.Handle(p, new SellCmd(uid)); z.Handle(p, new SellCmd(uid)); Assert.Equal(45L, p.C.Gold); Assert.Equal(0, p.C.Bag.Count);
    }

    [Fact]
    public void Comprar_exige_ouro_e_nao_vende_item_raro()
    {
        var (z, p) = New(); z.Handle(p, new BuyCmd("arma_ferro")); Assert.Equal(0, p.C.Bag.Count);
        p.C.Gold = 10_000; z.Handle(p, new BuyCmd("arma_runica")); Assert.Equal(0, p.C.Bag.Count);
        z.Handle(p, new BuyCmd("arma_ferro")); Assert.Equal(1, p.C.Bag.Count); Assert.Equal(9820L, p.C.Gold);
        p.X = 300; z.Handle(p, new BuyCmd("hp")); Assert.Equal(9820L, p.C.Gold); // longe da loja
    }

    [Fact]
    public void Missao_dos_lobos_do_aceite_ao_premio()
    {
        var (z, p) = New(); p.X = 10; p.Z = -6; z.Handle(p, new QuestCmd()); Assert.Equal(0, p.C.QuestN);
        for (int k = 0; k < 8; k++) { var m = z.Mobs.Where(w => w.S.Id == "wolf" && w.Alive).First(); Kill(z, p, m); }
        Assert.Equal(8, p.C.QuestN); p.X = 10; p.Z = -6; z.Handle(p, new QuestCmd());
        Assert.Equal(1, p.C.Quest); Assert.True(p.C.Bag.Any(b => b.Id == "manto_lobo")); Assert.True(p.C.Level >= 2);
    }

    [Fact]
    public void Personagem_gravado_volta_igual_e_gravacao_estragada_nao_derruba()
    {
        var (z, p) = New(); z.GiveItem(p, "gibao_couro"); p.C.Gold = 77; p.C.Level = 4; Zone.StorePos(p);
        var c = Character.FromJson(p.C.ToJson(), "warrior"); Assert.Equal(77L, c.Gold); Assert.Equal(4, c.Level); Assert.Equal(p.C.Bag[0].Uid, c.Bag[0].Uid);
        Assert.Equal(1, Character.FromJson("{quebrado", "archer").Level);
        Assert.Equal(0, Character.FromJson("""{"Bag":[{"Uid":"x","Id":"espada_de_deus"}],"Level":999}""", "archer").Bag.Count);
    }

    [Fact]
    public void Conversa_e_limpa_e_limitada() { Assert.Equal("oi b", Zone.Clean(" oi <b>\n")); Assert.Equal(120, Zone.Clean(new string('a', 500)).Length); }

    [Fact]
    public void Toda_missao_e_todo_saque_apontam_para_algo_que_existe()
    {
        foreach (var q in Data.Quests) { Assert.True(q.Item is null || Data.Items.ContainsKey(q.Item)); Assert.True(q.Mob.StartsWith("boss:") ? Data.Camps.Any(c => c.Id == q.Mob[5..] && c.BossName is not null) : Data.Camps.Any(c => c.Mob == q.Mob)); }
        foreach (var (mob, item, _) in Data.Drops) { Assert.True(Data.MobById.ContainsKey(mob)); Assert.True(Data.Items.ContainsKey(item)); }
        foreach (var c in Data.Camps) Assert.True(Math.Sqrt(c.X * c.X + c.Z * c.Z) - c.R > Data.SafeR); // nenhum acampamento dentro da cidade
    }
}
