using ReinoArcano.Api.World;
using Xunit;

namespace ReinoArcano.Api.Tests;

// v146: fogueira de acampamento
public class WorldV146Tests
{
    private static (Zone Z, Player A, Player B, Player C) Trio()
    {
        var z = new Zone(7); var a = new Player(1, 1, "Ana", Character.FromJson(null, "mage")); var b = new Player(2, 2, "Beto", Character.FromJson(null, "warrior")); var c = new Player(3, 3, "Caio", Character.FromJson(null, "archer"));
        z.Docs.Friends[1] = new() { [2] = "Beto" }; z.Docs.Friends[2] = new() { [1] = "Ana" }; z.Join(a); z.Join(b); z.Join(c); foreach (var m in z.Mobs) m.Hp = 0; foreach (var p in new[] { a, b, c }) { (p.X, p.Z) = (0, 200); p.HurtT = 99; p.FoughtT = -99; } z.Tick(.1); foreach (var p in new[] { a, b, c }) p.Ev.Clear(); return (z, a, b, c);
    }
    [Fact] public void Fogueira_cura_quem_esta_perto_e_fora_de_combate()
    {
        var (z, a, b, c) = Trio(); z.Handle(a, new ActCmd("camp", ["light"])); Assert.True(a.CampUntil > 0); Assert.Contains(b.Ev, e => (string)e[0] == "camps" && ((object[][])e[1]).Length == 1);
        b.Hp = 10; b.Mp = 0; c.Hp = 10; c.X += 40; for (int i = 0; i < 50; i++) z.Tick(.1); Assert.True(b.Hp > 10 + b.C.MaxHp * .15, $"{b.Hp}"); Assert.True(b.Mp > 15); Assert.True(b.Buffs["fogueira"] > 0); Assert.False(c.Buffs.ContainsKey("fogueira")); Assert.True(b.Hp - 10 > (c.Hp - 10) * 2 + b.C.MaxHp * .1, $"{b.Hp} {c.Hp}"); // longe, só o descanso de sempre
        b.Buffs.Remove("fogueira"); b.HurtT = 0; z.Tick(.1); Assert.False(b.Buffs.ContainsKey("fogueira")); // acabou de apanhar: a fogueira não cura
    }
    [Fact] public void Fogueira_tem_regras_para_acender()
    {
        var (z, a, b, c) = Trio(); a.Inst = 4; z.Handle(a, new ActCmd("camp", ["light"])); Assert.Equal(0, a.CampUntil); a.Inst = 0; a.HurtT = 0; z.Handle(a, new ActCmd("camp", ["light"])); Assert.Equal(0, a.CampUntil);
        a.HurtT = 99; (a.X, a.Z) = (0, 14); z.Tick(.1); z.Handle(a, new ActCmd("camp", ["light"])); Assert.Equal(0, a.CampUntil); // dentro da cidade
        (a.X, a.Z) = (0, 200); z.Tick(.1); z.Handle(a, new ActCmd("camp", ["light"])); var until = a.CampUntil; Assert.True(until > 0); a.X += 30; z.Handle(a, new ActCmd("camp", ["light"])); Assert.Equal(0, a.CampX); // a lenha ainda não secou
    }
    [Fact] public void Quem_cai_perto_renasce_na_fogueira_do_amigo_e_o_estranho_nao()
    {
        var (z, a, b, c) = Trio(); z.Handle(a, new ActCmd("camp", ["light"])); b.X += 60; b.Dead = true; b.Hp = 0; c.X += 60; c.Dead = true; c.Hp = 0; var gold = b.C.Gold;
        z.Handle(c, new ActCmd("camp", ["back"])); Assert.True(c.Dead); z.Handle(b, new ActCmd("camp", ["back"])); Assert.False(b.Dead); Assert.InRange(b.X, 0, 3); Assert.InRange(b.Hp, b.C.MaxHp * .49, b.C.MaxHp * .51); Assert.Equal(gold, b.C.Gold);
        b.Dead = true; b.X = 900; z.Handle(b, new ActCmd("camp", ["back"])); Assert.True(b.Dead); // longe demais
        var mine = ((object[][])b.Ev.Last(e => (string)e[0] == "camps")[1]); Assert.Equal(1, (int)mine[0][4]);
    }
    [Fact] public void Abismo_em_revezamento_continua_do_andar_do_amigo_e_fica_fora_do_placar()
    {
        var z = new Zone(7); var ca = Character.FromJson(null, "mage"); var cb = Character.FromJson(null, "warrior"); ca.Level = cb.Level = 40; var a = new Player(1, 1, "Ana", ca); var b = new Player(2, 2, "Beto", cb); z.Join(a); z.Join(b);
        z.Docs.Friends[1] = new() { [2] = "Beto" }; z.Docs.Friends[2] = new() { [1] = "Ana" }; (a.X, a.Z) = (0, 14); (b.X, b.Z) = (2, 14); z.Tick(.1);
        z.Handle(a, new ActCmd("crypt", ["enter", "abismo"])); Assert.NotEqual(0, a.Inst); var inst = a.Inst;
        var die = typeof(Zone).GetMethod("Die", System.Reflection.BindingFlags.NonPublic | System.Reflection.BindingFlags.Instance)!;
        void Clear(Player p) { p.InvulnT = 999; foreach (var m in z.Mobs.Where(m => m.Inst == p.Inst && m.Alive).ToArray()) { m.Hp = 0; die.Invoke(z, [m]); } for (int i = 0; i < 60; i++) z.Tick(.1); }
        for (int f = 0; f < 4; f++) Clear(a); for (int i = 0; i < 4000 && a.Inst == inst && !z.Docs.Batons.ContainsKey(1); i++) z.Tick(.5); // deixa o tempo acabar
        var baton = z.Docs.Batons[1]; Assert.True(baton.Floor >= Zone.BatonMin, $"andar {baton.Floor}"); for (int i = 0; i < 400 && b.Inst == 0 && a.Inst != 0; i++) z.Tick(.1);
        b.Ev.Clear(); z.Handle(b, new ActCmd("abyss", ["top", ""])); var top = b.Ev.Last(e => (string)e[0] == "abyss" && (string)e[1] == "top"); Assert.Equal(baton.Floor, (int)((object[])top[5])[1]);
        (b.X, b.Z) = (2, 14); z.Tick(.1); z.Handle(b, new ActCmd("crypt", ["enter", "abismo:r"])); Assert.NotEqual(0, b.Inst); Assert.Contains(b.Ev, e => (string)e[0] == "abyss" && (string)e[1] == "floor" && (int)e[2] == baton.Floor);
        Assert.False(z.Docs.Batons.ContainsKey(1)); var best = b.C.Abyss; Clear(b); Assert.Equal(best, b.C.Abyss); Assert.False(z.Docs.Abyss.Any(r => r.Acc == 2)); // fora do placar
    }
    [Fact] public void Aura_vai_uma_vez_so_e_sem_contagem()
    {
        // perto da fogueira o efeito é renovado a cada instante; a tela recebe uma vez (tempo -1: sem contagem) e de novo só quando ele acaba
        var (z, a, _, _) = Trio(); z.Handle(a, new ActCmd("camp", ["light"])); a.Hp = 10; int sent = 0; double left = 0;
        for (int i = 0; i < 40; i++) { z.Tick(.1); var v = System.Text.Json.JsonSerializer.SerializeToElement(z.View(a)); if (v.TryGetProperty("ef", out var ef) && ef.ValueKind == System.Text.Json.JsonValueKind.Array) foreach (var r in ef.EnumerateArray()) if (r[0].GetString() == "fogueira") { sent++; left = r[1].GetDouble(); } }
        Assert.Equal(1, sent); Assert.Equal(-1, left);
        (a.X, a.Z) = (60, 200); bool gone = false; for (int i = 0; i < 12; i++) { z.Tick(.1); var v = System.Text.Json.JsonSerializer.SerializeToElement(z.View(a)); if (v.TryGetProperty("ef", out var ef) && ef.ValueKind == System.Text.Json.JsonValueKind.Array && !ef.EnumerateArray().Any(r => r[0].GetString() == "fogueira")) gone = true; }
        Assert.True(gone); // saiu de perto: a lista vem de novo, já sem a fogueira
        foreach (var id in Zone.Auras) Assert.True(id is "exercito" or "fogueira" or "circulo" or "firme");
    }
}
