namespace ReinoArcano.Api.World;

public class PuzzleRun { public string Id = ""; public int[] State = []; public int Step; public double At; }
public partial class Zone
{
    // ---------- voo entre as ilhas ----------
    // O cliente voa; o servidor só decide quanto tempo alguém pode ficar sem chão, até onde e com que velocidade (o Budget de sempre).
    private const double GlideSlack = 5; // aparelho lento desenha o voo em câmera lenta: o relógio daqui não pode puni-lo
    private double GlideTime(Player p) => Data.GlideS + (p.C.Has("wind") ? Data.WindCloak : 0);
    private bool Aloft(Player p) => p.SoarAt > 0;
    private bool MayFly(Player p, MoveCmd m)
    {
        if (p.Mounted || p.StunT > 0 || !Data.Isles.Any(i => Dist(m.X, m.Z, i.X, i.Z) < i.R + Data.GlideFar)) return false;
        if (!Aloft(p)) { if (!Data.OnSky(p.X, p.Z, .6)) return false; p.Perch = Data.OnSky(p.X, p.Z, -.8) ? (p.X, p.Z) : p.Perch.X > Data.SkyEdge && Dist(p.Perch.X, p.Perch.Z, p.X, p.Z) < 30 ? p.Perch : (p.X, p.Z); p.SoarAt = Now; }
        return Now - p.SoarAt < GlideTime(p) + GlideSlack;
    }
    private void Fell(Player p, bool hurt = true)
    {
        if (!Aloft(p)) return; p.SoarAt = 0; p.X = p.LX = p.Perch.X; p.Z = p.LZ = p.Perch.Z; p.Budget = MoveCap; p.InvulnT = Math.Max(p.InvulnT, 2); p.Say("fix", Math.Round(p.X, 2), Math.Round(p.Z, 2));
        if (hurt) { var d = Math.Round(p.C.MaxHp * Data.FallHurt); p.Hp = Math.Max(1, p.Hp - d); p.Say("fell", d); } Near(p.X, p.Z, p.Inst, o => { if (o != p) o.Say("soar", p.Id, 0); });
    }
    private void TickSoar()
    {
        foreach (var p in Players.Values)
        {
            if (p.Inst != 0 || !Data.InSky(p.X)) { p.SoarAt = 0; continue; } var on = Data.OnSky(p.X, p.Z, .6);
            if (on) { if (Aloft(p)) { p.SoarAt = 0; Near(p.X, p.Z, 0, o => { if (o != p) o.Say("soar", p.Id, 0); }); } if (Data.OnSky(p.X, p.Z, -.8)) p.Perch = (p.X, p.Z); }
            else if (Aloft(p) && (p.Dead || Now - p.SoarAt > GlideTime(p) + GlideSlack)) Fell(p, !p.Dead);
        }
    }
    private void SoarAct(Player p, string y) // só desenho para os outros: a altura em que ele está
    {
        if (y == "fall") { Fell(p); return; } if (!Aloft(p) || Now - p.SoarTold < .25 || !double.TryParse(y, System.Globalization.CultureInfo.InvariantCulture, out var h) || !double.IsFinite(h)) return; p.SoarTold = Now; h = Math.Round(Math.Clamp(h, 200, 420), 1); Near(p.X, p.Z, p.Inst, o => { if (o != p) o.Say("soar", p.Id, h); });
    }

    // ---------- enigmas: cada herói tem o próprio tabuleiro; o servidor guarda as peças e sabe a resposta ----------
    private int[] Song(Puzzle z) { var r = new Random(Day * 31 + 7); var s = new int[z.Turns]; for (int i = 0; i < s.Length; i++) do s[i] = r.Next(z.Pieces); while (i > 0 && s[i] == s[i - 1]); return s; }
    private void PuzzleAct(Player p, string what, string id, string arg)
    {
        var z = Data.Puzzles.FirstOrDefault(x => x.Id == id); if (z is null || p.Dead || p.Inst != 0 || Dist(p.X, p.Z, z.X, z.Z) > 24 || Now - p.PuzAt < .1) return; p.PuzAt = Now;
        if (p.C.Level < z.Lv) { p.Say("msg", $"A pedra não responde. Volte no nível {z.Lv}."); return; }
        var r = p.Puz is { } old && old.Id == id ? old : p.Puz = new PuzzleRun { Id = id, State = z.Kind == "giro" ? [.. Enumerable.Range(0, z.Pieces).Select(i => (z.Answer[i] + 1 + i % (z.Turns - 1)) % z.Turns)] : [] };
        void Show(string how, int n = -1) => p.Say("puz", id, how, r.State, r.Step, n);
        if (what == "look") { Show("state"); return; }
        if (what == "song" && z.Kind == "coro") { r.Step = 0; p.Say("puz", id, "song", Song(z), 0, -1); return; }
        if (!int.TryParse(arg, out var k) || k < 0 || k >= z.Pieces) return;
        if (what == "turn" && z.Kind == "giro") { r.State[k] = (r.State[k] + 1) % z.Turns; Show("turn", k); if (r.State.SequenceEqual(z.Answer)) Solved(p, z); }
        else if (what == "touch" && z.Kind == "coro") { var s = Song(z); if (s[r.Step] == k) { r.Step++; Show("ok", k); if (r.Step == s.Length) { r.Step = 0; Solved(p, z); } } else { r.Step = 0; Show("bad", k); } }
        else if (what == "step" && z.Kind == "lajes")
        {
            var (sx, sz) = Data.Slab(z, k); if (Dist(p.X, p.Z, sx, sz) > 2.6) return; if (r.Step > 0 && z.Answer[r.Step - 1] == k) return; // ainda na mesma pedra
            if (r.Step < z.Answer.Length && z.Answer[r.Step] == k) { r.Step++; Show("ok", k); if (r.Step == z.Answer.Length) { r.Step = 0; Solved(p, z); } } else { r.Step = 0; Show("bad", k); }
        }
    }
    private void Solved(Player p, Puzzle z)
    {
        p.Puz = null; var first = p.C.Deeds.GetValueOrDefault("puz_" + z.Id) == 0; p.Say("puz", z.Id, "done", Array.Empty<int>(), 0, first ? 1 : 0); if (!first) return;
        if (z.Id == "observatorio" && !GiveItem(p, "manto_vento")) return; // mochila cheia: resolve de novo depois de abrir espaço
        Deed(p, "puz_" + z.Id); var gold = 400 + z.Lv * 120; p.C.Gold += gold; p.Say("gold", gold, 0); AddMat(p.C, "essencia", 5); p.Say("gather", "done", "essencia", 5); GiveXp(p, (int)(Data.XpNeed(Math.Min(p.C.Level, z.Lv + 6)) * .25)); p.Hp = Math.Min(p.Hp, p.C.MaxHp); SendMe(p); Checkpoint?.Invoke(p);
    }

    // ---------- cidade viva ----------
    public int CityTotal => Docs.Fallen.Values.Sum(); public int CityStageNow => Data.CityStage(CityTotal); private double StagePrice => 1 - Data.StageOff * CityStageNow;
    private void CityFeat(Mob m)
    {
        if (!m.Boss || m.Body is not null || m.Camp.Id == "gemeo") return; var id = TrophyOf(m); if (id is null) return; var was = CityStageNow; var first = !Docs.Fallen.ContainsKey(id); Docs.Fallen[id] = Docs.Fallen.GetValueOrDefault(id) + 1; Settle();
        foreach (var o in Players.Values) { TellCity(o); if (first) o.Say("sys", $"Um pedestal novo na Alameda dos Caídos: {NameOf(m)}."); if (CityStageNow > was) o.Say("grown", CityStageNow); }
    }
    private static string? TrophyOf(Mob m) => m.S.Id switch { "hydra" or "nameless" => "hidra", "devourer" => "raide", "sky_king" => "azhurel", _ => m.Camp.BossName is not { } n ? null : n.StartsWith("Krag") ? "krag" : n.StartsWith("Malakor") ? "malakor" : n.StartsWith("O Guardião") ? "guardiao" : n.StartsWith("Vulkar") ? "vulkar" : n.StartsWith("O Sineiro") ? "sineiro" : n.StartsWith("Glacius") ? "glacius" : n.StartsWith("Astério") ? "mundial" : null };
    private void TellCity(Player p) => p.Say("realm", CityTotal, CityStageNow, Docs.Fallen);
}
