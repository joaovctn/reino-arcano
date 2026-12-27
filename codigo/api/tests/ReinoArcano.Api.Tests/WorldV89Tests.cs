using ReinoArcano.Api.World;
using Xunit;

namespace ReinoArcano.Api.Tests;

public class WorldV89Tests
{
    static (Zone, Player) Hero(int lv, string cls = "warrior") { var z = new Zone(5); var p = new Player(1, 1, "H", new Character { Cls = cls, Level = lv }); z.Join(p); return (z, p); }
    static void Up(Zone z, Player p) { p.X = Data.SkyGateX + 2; p.Z = Data.SkyGateZ; z.Handle(p, new ActCmd("travel", ["ceu"])); }

    [Fact] public void PortaoLevaAteOCaisEQuemChegaFicaEmLugarSeguro()
    {
        var (z, p) = Hero(29); Up(z, p); Assert.False(Data.InSky(p.X)); // nível baixo: o portão não leva
        (z, p) = Hero(30); Up(z, p); Assert.True(Data.InDock(p.X, p.Z) && p.Safe); z.Tick(.1); Assert.True(Data.InDock(p.X, p.Z));
        (z, p) = Hero(30); p.X = 200; p.Z = 200; z.Handle(p, new ActCmd("travel", ["ceu"])); Assert.False(Data.InSky(p.X)); // longe do portão e da praça
    }
    [Fact] public void DaParaAndarDoCaisAteAzhurelSemPisarNoVazio()
    {
        var (z, p) = Hero(100); Up(z, p); foreach (var m in z.Mobs) { m.Hp = 0; m.RespawnT = 1e9; }
        foreach (var (x, zz, _, _) in Data.Isles.Take(7)) for (int i = 0; i < 900 && Zone.Dist(p.X, p.Z, x, zz) > 2; i++) { var d = Zone.Dist(p.X, p.Z, x, zz); var s = Math.Min(.8, d); z.Handle(p, new MoveCmd(p.X + (x - p.X) / d * s, p.Z + (zz - p.Z) / d * s, 0)); z.Tick(.1); }
        var last = Data.Isles[6]; Assert.True(Zone.Dist(p.X, p.Z, last.X, last.Z) < 3, $"parou em {p.X:F0},{p.Z:F0}");
        p.X = last.X; p.Z = last.Z - last.R + .5; z.Tick(.5); z.Handle(p, new MoveCmd(last.X, last.Z - last.R - 3, 0)); for (int i = 0; i < 200; i++) z.Tick(.1); Assert.True(Data.OnSky(p.X, p.Z)); // fora da borda só planando (v94), e por poucos segundos
    }
    [Fact] public void MonstrosDoCeuNascemNoChaoENenhumPassaDoNivelDaIlha()
    {
        var (z, p) = Hero(100); var sky = z.Mobs.Where(m => Data.InSky(m.X)).ToArray(); Assert.True(sky.Length > 45); Assert.True(sky.All(m => Data.OnSky(m.X, m.Z)));
        for (int i = 0; i < 400; i++) z.Tick(.1); Assert.True(sky.All(m => Data.OnSky(m.X, m.Z, 1.5))); Assert.True(sky.Count(m => m.Lv > 100) >= 18); Assert.Equal(112, sky.Single(m => m.Boss).Lv);
    }
    [Fact] public void QuemCaiLaEmCimaAcordaNoCais() { var (_, p) = Hero(100); p.X = 1545; p.Z = -1600; var (x, z) = Zone.Revive(p); Assert.True(Data.InDock(x, z)); }
    [Fact] public void AzhurelPuxaEChamaOCoro()
    {
        var (z, p) = Hero(100); var b = z.Mobs.Single(m => m.Camp.Id == "azhurel"); foreach (var m in z.Mobs) if (m != b) { m.Hp = 0; m.RespawnT = 1e9; }
        p.X = b.X + 20; p.Z = b.Z; var n = z.Mobs.Count; b.Threat[1] = 5; b.Hp = b.MaxHp * .56; z.StrikeForTest(p, b, b.MaxHp * .02); Assert.Equal(n + 2, z.Mobs.Count); Assert.True(p.X < b.X + 8); Assert.True(Data.OnSky(p.X, p.Z));
        z.StrikeForTest(p, b, b.MaxHp); Assert.Equal(1, p.C.Deeds.GetValueOrDefault("azhurel"));
    }
    [Fact] public void CadaDegrauDoCeuTemEquipamentoMelhor()
    {
        var w = Data.Items.Values.Where(i => i.Slot == Slot.Weapon && i.Lv >= 27).OrderBy(i => i.Lv).ThenBy(i => i.Atk).ToArray(); Assert.True(w.Zip(w.Skip(1)).All(t => t.Second.Atk >= t.First.Atk));
        foreach (var lv in new[] { 36, 52, 68, 84, 100 }) Assert.True(Data.SkyLoot(lv).All(id => Data.Items[id].Lv <= lv)); Assert.True(Data.Drops.All(d => Data.Items.ContainsKey(d.Item) && Data.MobById.ContainsKey(d.Mob)));
        Assert.True(Data.XpNeed(30) == (int)(60 * Math.Pow(30, 1.55)) && Data.XpNeed(99) > 250_000);
    }
}
