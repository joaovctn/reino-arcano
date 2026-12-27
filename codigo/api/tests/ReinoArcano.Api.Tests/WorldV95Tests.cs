using ReinoArcano.Api.World;
using Xunit;

namespace ReinoArcano.Api.Tests;

public class WorldV95Tests
{
    static (Zone, Player) Hero(int lv, string cls = "warrior", int seed = 5) { var z = new Zone(seed); var p = new Player(1, 1, "Joao", new Character { Cls = cls, Level = lv, Gold = 1000 }); z.Join(p); p.X = 0; p.Z = 0; z.Tick(.1); return (z, p); }
    static void Run(Zone z, double s, Action? each = null) { for (double t = 0; t < s; t += .1) { each?.Invoke(); z.Tick(.1); } }
    static List<object[]> Ev(Player p, string k, string? sub = null) => p.Ev.Where(e => (string)e[0] == k && (sub is null || (string)e[1] == sub)).ToList();
    static (Zone, Player) Inside(int lv = 74) { var (z, p) = Hero(lv); z.Handle(p, new ActCmd("crypt", ["enter", "carcaca"])); Assert.True(p.Inst != 0); return (z, p); }
    static void Clear(Zone z, Player p) { foreach (var m in z.Mobs.Where(m => m.Inst == p.Inst && m.Alive).ToArray()) { p.X = m.X; p.Z = m.Z - 2; m.Threat[p.Id] = 1; z.StrikeForTest(p, m, 1e9); } z.Tick(.1); p.InvulnT = 1; }
    static Mob Heart(Zone z, Player p) { Clear(z, p); Clear(z, p); p.X = Data.CryptX - 14; p.Z = Data.CryptZ + 94; return z.Mobs.First(m => m.Inst == p.Inst && m.S.Id == "serpe_heart"); }
    [Fact] public void PortaPedeNivelSetenta() { var (z, p) = Hero(69); z.Handle(p, new ActCmd("crypt", ["enter", "carcaca"])); Assert.Equal(0, p.Inst); var (y, q) = Hero(73); y.Handle(q, new ActCmd("crypt", ["enter", "carcaca:h"])); Assert.Equal(0, q.Inst); Inside(70); }
    [Fact] public void MareMordeQuemNaoEstaNoOsso()
    {
        var (z, p) = Inside(); Run(z, 30, () => p.InvulnT = 1); Assert.Empty(Ev(p, "carcass", "tide")); // na garganta não há maré
        Clear(z, p); foreach (var m in z.Mobs.Where(m => m.Inst == p.Inst)) { m.StunT = 999; m.Dmg = 0; } double lost(double x, double zz) { p.Hp = p.C.MaxHp; var low = p.Hp; p.Ev.Clear(); Run(z, 22.7, () => { p.X = Data.CryptX - 14 + x; p.Z = Data.CryptZ + zz; p.InvulnT = 0; p.Ev.RemoveAll(e => (string)e[0] != "hurt"); foreach (var m in z.Mobs.Where(m => m.Inst == p.Inst)) { m.StunT = 9; m.Threat.Clear(); } }); return Ev(p, "hurt").Sum(e => Convert.ToDouble(e[1])) / p.C.MaxHp; }
        var b = Data.Bones[2]; Assert.InRange(lost(b.X, b.Z), 0, .02); Assert.InRange(lost(0, 24), .5, .7);
    }
    [Fact] public void CoracaoAbreDepoisDaBatidaEApressa()
    {
        var (z, p) = Inside(); var h = Heart(z, p); double hit() { var a = h.Hp; z.StrikeForTest(p, h, 1000); return a - h.Hp; } Assert.InRange(hit(), 300, 400); p.Ev.Clear(); var t = 0; while (Ev(p, "carcass", "beat").Count == 0 && t++ < 100) { p.InvulnT = 1; z.Tick(.1); } Assert.InRange(hit(), 1400, 1600);
        Run(z, 3, () => p.InvulnT = 1); Assert.InRange(hit(), 300, 400); double gap() { p.Ev.Clear(); Run(z, 26, () => p.InvulnT = 1); return Convert.ToDouble(Ev(p, "carcass", "beat").Last()[2]); } var slow = gap(); h.Hp = h.MaxHp * .3; h.Phase = 2; Assert.True(gap() < slow - 1);
        Assert.NotEmpty(Ev(p, "carcass", "spurt"));
    }
    [Fact] public void CoaguloQueChegaRemenda()
    {
        var (z, p) = Inside(); var h = Heart(z, p); h.Hp = h.MaxHp * .56; z.Tick(.1); z.StrikeForTest(p, h, h.MaxHp * .08); var clots = z.Mobs.Where(m => m.Camp.Id == "coagulo").ToArray(); Assert.Equal(3, clots.Length); var hp = h.Hp; clots[0].Hp = 1; z.StrikeForTest(p, clots[0], 99); Assert.False(clots[0].Alive);
        Run(z, 24, () => p.InvulnT = 1); Assert.True(h.Hp > hp + h.MaxHp * .09 && h.Hp < hp + h.MaxHp * .11); Assert.Empty(z.Mobs.Where(m => m.Camp.Id == "coagulo" && m.Alive));
    }
    [Fact] public void PararOCoracaoPaga() { var (z, p) = Inside(); var h = Heart(z, p); h.Hp = 5; h.Phase = 3; var g = p.C.Gold; z.StrikeForTest(p, h, 1e6); Assert.False(h.Alive); Assert.True(p.C.Gold > g + 10000); Assert.Equal(1, p.C.Deeds["run_carcaca"]); Assert.Contains(Data.Titles, t => t.Id == "ultimo_pulso" && t.Has(p.C)); }
    [Fact] public void RenascerVoltaAoUmEFicaMaisForte()
    {
        var (z, p) = Hero(99); z.GiveItem(p, "arma_ultimo_ceu"); z.Handle(p, new ActCmd("reborn", [])); Assert.Equal(99, p.C.Level); p.C.Level = 100; p.C.Tal["carne"] = 3; z.Handle(p, new EquipCmd(p.C.Bag[0].Uid)); Assert.Single(p.C.Eq); var plain = new Character { Cls = "warrior", Level = 1 };
        p.X = 300; z.Tick(.1); z.Handle(p, new ActCmd("reborn", [])); Assert.Equal(100, p.C.Level); p.X = 0; z.Tick(.1); z.Handle(p, new ActCmd("reborn", []));
        Assert.Equal(1, p.C.Level); Assert.Equal(1, p.C.Reborn); Assert.Empty(p.C.Eq); Assert.Empty(p.C.Tal); Assert.Contains(p.C.Bag, b => b.Id == "arma_ultimo_ceu"); Assert.Equal(plain.Atk * 1.03, p.C.Atk, 3); Assert.True(p.C.MaxHp > plain.MaxHp);
        z.GiveXp(p, 10); Assert.Equal(16, p.C.Xp); p.C.Reborn = 40; Assert.Equal(plain.Atk * 1.15, p.C.Atk, 3); z.Handle(p, new ActCmd("reborn", [])); Assert.Equal(40, p.C.Reborn); // nível 1 não renasce
        var back = Character.FromJson(p.C.ToJson(), "warrior"); Assert.Equal(40, back.Reborn);
    }
    [Fact] public void RenascerPedeEspacoNaMochila() { var (z, p) = Hero(100); z.GiveItem(p, "arma_ultimo_ceu"); z.Handle(p, new EquipCmd(p.C.Bag[0].Uid)); while (p.C.Bag.Count < Data.BagSize) z.GiveItem(p, "arma_ferro"); z.Handle(p, new ActCmd("reborn", [])); Assert.Equal(100, p.C.Level); Assert.Single(p.C.Eq); }
    [Fact] public void OssosForaDasColunas() { foreach (var b in Data.Bones) for (double q = -6; q <= 106; q += 14) foreach (var s in new[] { -17, 17 }) Assert.True(Math.Sqrt((b.X - s) * (b.X - s) + (b.Z - q) * (b.Z - q)) > 4.5, $"{b}"); }
}
