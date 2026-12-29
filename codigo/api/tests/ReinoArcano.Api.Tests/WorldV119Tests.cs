using ReinoArcano.Api.World;
using Xunit;

namespace ReinoArcano.Api.Tests;

// v119 — a história inteira tem de fechar com qualquer classe, sozinho.
public class WorldV119Tests
{
    // O monstro que recua andando passava pela grade fechada. A sala nunca ficava vazia e a grade nunca abria.
    [Fact] public void Nenhum_monstro_sai_da_sala_enquanto_a_grade_esta_fechada()
    {
        foreach (var kind in new[] { "cripta", "fornalha", "catedral", "raiz", "carcaca", "desafio" }) foreach (var side in new[] { (0.0, -1.0), (1.0, 0.0), (-1.0, 0.0) })
        {
            var z = new Zone(11); var c = Character.FromJson(null, "warrior"); c.Level = 80; var p = new Player(1, 1, "Ana", c); z.Join(p); p.X = 0; p.Z = 14; z.Handle(p, new ActCmd("crypt", ["enter", kind])); Assert.True(p.Inst != 0, kind);
            var gate = z.RunOf(p)!.GateZ;
            for (int i = 0; i < 900; i++)
            {
                p.InvulnT = 5; p.Hp = c.MaxHp; var m = z.Mobs.Where(q => q.Inst == p.Inst && q.Alive).OrderBy(q => q.Job == "atirador" ? 0 : 1).ThenBy(q => q.Id).First(); m.Threat[p.Id] = 50; (p.X, p.Z) = (m.X + side.Item1 * 2, m.Z + side.Item2 * 2); p.Ev.Clear(); z.Tick(.1); // sempre empurrando para o outro lado
                foreach (var q in z.Mobs.Where(q => q.Inst == p.Inst && q.Alive)) { Assert.True(q.Z < gate, $"{kind}: {q.S.Id} passou da grade ({q.Z:F1} > {gate})"); Assert.True(Math.Abs(q.X - (Data.CryptX - 14)) <= 27.5 && q.Z > Data.CryptZ - 11 && q.Z < Data.CryptZ + 111, $"{kind}: {q.S.Id} entrou na parede em {q.X:F1},{q.Z:F1}"); }
            }
        }
    }

    // Terremoto, onda e flecha perfurante jogam o monstro para trás: ele também não pode passar pela grade nem pela parede.
    [Fact] public void Empurrao_do_jogador_nao_atravessa_a_grade_nem_a_parede()
    {
        var shove = typeof(Zone).GetMethod("Shove", System.Reflection.BindingFlags.NonPublic | System.Reflection.BindingFlags.Instance)!;
        foreach (var kind in new[] { "fornalha", "catedral", "raiz", "carcaca", "desafio", "abismo" })
        {
            var z = new Zone(5); var c = Character.FromJson(null, "warrior"); c.Level = 80; var p = new Player(1, 1, "Ana", c); z.Join(p); p.X = 0; p.Z = 14; z.Handle(p, new ActCmd("crypt", ["enter", kind])); Assert.True(p.Inst != 0, kind); var r = z.RunOf(p)!;
            foreach (var (dx, dz) in new[] { (0.0, -1.0), (0.0, 1.0), (1.0, 0.0), (-1.0, 0.0) }) foreach (var m in z.Mobs.Where(q => q.Inst == p.Inst && q.Alive && !q.Boss).ToArray()) for (int i = 0; i < 40; i++)
            {
                (p.X, p.Z) = (m.X + dx, m.Z + dz); shove.Invoke(z, [p, m, 6.0]);
                Assert.True(m.Z < Math.Min(r.GateZ, Data.CryptZ + 111) && m.Z > Data.CryptZ - 11 && Math.Abs(m.X - (Data.CryptX - 14)) <= 27.5, $"{kind}: {m.S.Id} foi parar em {m.X:F1},{m.Z:F1}");
            }
        }
    }
}
