using ReinoArcano.Api.World;
using Xunit;

namespace ReinoArcano.Api.Tests;

// v144: recado fincado no mundo e presente pelo correio, só entre amigos
public class WorldV144Tests
{
    private static (Zone Z, Player A, Player B, Player C) Trio()
    {
        var z = new Zone(7); var a = new Player(1, 1, "Ana", Character.FromJson(null, "mage")); var b = new Player(2, 2, "Beto", Character.FromJson(null, "warrior")); var c = new Player(3, 3, "Caio", Character.FromJson(null, "archer"));
        z.Docs.Friends[1] = new() { [2] = "Beto" }; z.Docs.Friends[2] = new() { [1] = "Ana" }; z.Join(a); z.Join(b); z.Join(c); (a.X, a.Z) = (120, 150); return (z, a, b, c);
    }
    private static object[][] Notes(Player p) => (object[][])p.Ev.Last(e => (string)e[0] == "notes")[1];
    [Fact] public void Recado_aparece_para_o_autor_e_para_o_amigo_e_para_mais_ninguem()
    {
        var (z, a, b, c) = Trio(); c.Ev.Clear(); z.Handle(a, new ActCmd("note", ["put", "  o baú está <b>atrás</b> da pedra  "]));
        var n = Assert.Single(Notes(a)); Assert.Equal("Ana", (string)n[1]); Assert.Equal(120.0, (double)n[2]); Assert.Equal("o baú está batrás/b da pedra", (string)n[4]); Assert.Equal(1, (int)n[5]);
        Assert.Equal(0, (int)Assert.Single(Notes(b))[5]); Assert.False(c.Ev.Any(e => (string)e[0] == "notes" && ((object[][])e[1]).Length > 0));
        var d = new Player(4, 2, "Beto", Character.FromJson(null, "warrior")); z.Leave(b.Id); z.Join(d); Assert.Single(Notes(d)); // quem entra depois também vê
    }
    [Fact] public void Recado_tem_limite_some_com_o_tempo_e_so_o_dono_apaga()
    {
        var (z, a, b, c) = Trio(); for (int i = 0; i < 7; i++) { a.NoteAt = 0; z.Handle(a, new ActCmd("note", ["put", "n" + i])); } Assert.Equal(Zone.NoteMax, Notes(a).Length); Assert.Equal("n2", (string)Notes(a)[0][4]);
        var id = (int)Notes(a)[0][0]; z.Handle(b, new ActCmd("note", ["del", id.ToString()])); Assert.Equal(Zone.NoteMax, z.Docs.Notes.Count); z.Handle(a, new ActCmd("note", ["del", id.ToString()])); Assert.Equal(Zone.NoteMax - 1, Notes(a).Length);
        a.NoteAt = 0; a.Inst = 5; z.Handle(a, new ActCmd("note", ["put", "na masmorra"])); Assert.Equal(Zone.NoteMax - 1, z.Docs.Notes.Count); a.Inst = 0;
        z.Day += Zone.NoteDays + 1; a.NoteAt = 0; z.Handle(a, new ActCmd("note", ["put", "novo"])); Assert.Single(Notes(a));
    }
    [Fact] public void Presente_vai_para_o_amigo_mesmo_fora_do_reino_e_nunca_para_estranho()
    {
        var (z, a, b, c) = Trio(); a.C.Bag.Add(new BagItem { Uid = "u1", Id = "couraca_aco" }); a.C.Bag.Add(new BagItem { Uid = "u2", Id = "couraca_aco", Lock = true }); a.C.Gold = 500; var bg = b.C.Gold;
        z.Handle(a, new ActCmd("gift", ["3", "u1"])); Assert.Contains(a.C.Bag, i => i.Uid == "u1"); // Caio não é amigo
        z.Handle(a, new ActCmd("gift", ["2", "u2"])); Assert.Contains(a.C.Bag, i => i.Uid == "u2"); // com cadeado não vai
        z.Handle(a, new ActCmd("gift", ["2", "u1"])); Assert.False(a.C.Bag.Any(i => i.Uid == "u1")); Assert.Contains(b.C.Bag, i => i.Uid == "u1"); // online: cai na mochila
        z.Handle(a, new ActCmd("gift", ["2", "gold:9999"])); Assert.Equal(0, a.C.Gold); Assert.Equal(bg + 500, b.C.Gold);
        z.Leave(b.Id); a.C.Bag.Add(new BagItem { Uid = "u3", Id = "couraca_aco" }); z.Handle(a, new ActCmd("gift", ["2", "u3"])); Assert.Single(z.Docs.Mail[2].Items); Assert.Single(z.Docs.Letters[2]);
        var d = new Player(4, 2, "Beto", b.C); z.Join(d); Assert.Contains(d.C.Bag, i => i.Uid == "u3"); Assert.False(z.Docs.Mail.ContainsKey(2));
    }
}
