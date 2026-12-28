using System.Text.Json;
using ReinoArcano.Api.World;
using Xunit;

namespace ReinoArcano.Api.Tests;

public class WorldV115Tests
{
    private static (Zone Z, Player P) Hero(int lv = 40) { var z = new Zone(3); var c = Character.FromJson(null, "warrior"); c.Level = lv; var p = new Player(1, 1, "H", c); z.Join(p); return (z, p); }
    [Fact]
    public void Calca_e_bota_tem_lugar_proprio_no_corpo()
    {
        var (z, p) = Hero(); var def = p.C.Armor; z.GiveItem(p, "calca_vigia"); z.GiveItem(p, "bota_vigia"); foreach (var b in p.C.Bag.ToArray()) z.Handle(p, new EquipCmd(b.Uid));
        Assert.Equal("calca_vigia", p.C.Eq["Legs"].Id); Assert.Equal("bota_vigia", p.C.Eq["Boots"].Id); Assert.True(p.C.Armor > def); var back = Character.FromJson(p.C.ToJson(), "warrior"); Assert.Equal(2, back.Eq.Count); Assert.True(Zone.Looks(p.C).Any(x => (string)x[0] == "bota_vigia"));
    }
    [Fact]
    public void Toda_familia_tem_calca_e_bota_e_as_pecas_de_origem_existem()
    {
        foreach (var f in Data.LegFams) { Assert.Equal(Slot.Legs, Data.Items["calca_" + f.Id].Slot); Assert.Equal(Slot.Boots, Data.Items["bota_" + f.Id].Slot); foreach (var i in f.From) Assert.True(Data.Items.ContainsKey(i)); }
        foreach (var i in Data.Items.Values.Where(i => i.Slot is Slot.Legs or Slot.Boots)) { Assert.True(Enchants.Roll(i, [], new Random(1)).Length > 2); Assert.True(Enchants.All.Values.Count(e => e.Slots.Contains(i.Slot)) >= Enchants.Room(i)); Assert.False(Gems.Fits(i)); }
    }
    [Fact]
    public void Duas_pecas_a_mais_ajudam_sem_dobrar_a_resistencia()
    {
        foreach (var (lv, a, g, m, f) in new[] { (30, "couraca_real", "manopla_real", "manto_real", "real"), (100, "couraca_ultimo_ceu", "luvas_ultimo_ceu", "manto_ultimo_ceu", "ultimo_ceu") })
        {
            Character New() { var c = Character.FromJson(null, "warrior"); c.Level = lv; foreach (var (s, i) in new[] { ("Armor", a), ("Gloves", g), ("Cloak", m) }) c.Eq[s] = new BagItem { Uid = s, Id = i }; return c; }
            var x = New(); var y = New(); y.Eq["Legs"] = new BagItem { Uid = "l", Id = "calca_" + f }; y.Eq["Boots"] = new BagItem { Uid = "b", Id = "bota_" + f }; var gain = y.MaxHp / y.TakenMul / (x.MaxHp / x.TakenMul) - 1; Assert.InRange(gain, .05, .40); Assert.Equal(x.Atk, y.Atk);
        }
    }
    // O navegador desenha cada peça: o catálogo vai para um arquivo, e este teste reclama se alguém criar item e esquecer de atualizar (DUMP_ITEMS=1 regrava).
    [Fact]
    public void Catalogo_do_navegador_esta_em_dia()
    {
        var d = new DirectoryInfo(Environment.GetEnvironmentVariable("REINO_API") ?? AppContext.BaseDirectory); while (d is not null && !File.Exists(Path.Combine(d.FullName, "items.json"))) d = d.Parent; if (d is null) return; // dentro do Docker o arquivo não é copiado
        var now = JsonSerializer.Serialize(Data.Items.Values.OrderBy(i => i.Id, StringComparer.Ordinal).Select(i => new { id = i.Id, name = i.Name, slot = i.Slot.ToString(), tier = i.Tier, rar = i.Rar, lv = i.Lv, color = i.Color, plate = i.Plate, trim = i.Trim })); var file = Path.Combine(d.FullName, "items.json");
        if (Environment.GetEnvironmentVariable("DUMP_ITEMS") == "1") File.WriteAllText(file, now); Assert.Equal(now, File.ReadAllText(file));
    }
}
