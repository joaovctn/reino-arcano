using System.Text.Json;

namespace ReinoArcano.Api;

// Validação por replay: o jogo manda a lista do que aconteceu na partida
// ([segundo, "k", tipo, combo] = inimigo derrotado; [s, "c"] = combo de magias;
//  [s, "x", m] = daqui em diante os pontos valem m vezes (eclipse e lua de sangue: 1, 2 ou 4);
//  [s, "d", "b"|"t"|"o"] = construção/árvore/objeto destruído; [s, "w", n] = começou a onda n).
// O servidor refaz a conta dos pontos com a MESMA fórmula do jogo e confere se bate.
// Também barra o impossível: eventos fora de ordem, depois do fim da partida ou rápidos demais.
public static class ReplayValidator
{
    public static readonly Dictionary<string, int> Points = new()
    {
        ["knight"] = 10, ["golem"] = 50, ["wisp"] = 15, ["archer"] = 20, ["necro"] = 40, ["skeleton"] = 5, ["assassin"] = 35, ["shaman"] = 30, ["warden"] = 45, ["slime"] = 15, ["slimelet"] = 5, ["bat"] = 6, ["mimic"] = 50, ["specter"] = 45, ["efire"] = 35, ["eice"] = 35, ["estorm"] = 35, ["portal"] = 30,
        ["harpy"] = 12, ["mirror"] = 40, ["digger"] = 45, // temas da semana (src/enemies/variety.js)
        ["boss"] = 500, ["dragon"] = 1000, ["lich"] = 500, ["phylactery"] = 30, ["kraken"] = 700, ["tentacle"] = 40
    };
    public const int MaxEvents = 6000, MaxKillsPerSecond = 25, MaxCombosPerSecond = 5, MaxBreaksPerSecond = 30;
    public const double MinWaveSeconds = 2.0;
    public record Result(bool Ok, long Computed, string? Error);

    // Math.round do JavaScript arredonda .5 para cima; o Math.Round do C# usa "arredondamento do banqueiro".
    private static long JsRound(double x) => (long)Math.Floor(x + .5);

    private static bool WithinRate(Queue<double> q, double t, int max)
    {
        q.Enqueue(t);
        while (q.Count > 0 && q.Peek() < t - 1) q.Dequeue();
        return q.Count <= max;
    }

    private static readonly HashSet<string> BossKinds = ["boss", "dragon", "lich", "kraken"];
    public const int MinBossWave = 3;
    // Chefe de REGIÃO acorda quando o jogador chega perto, em qualquer onda (src/world/regions.js). Sem esta
    // folga, quem o derrotava tinha o placar honesto recusado. São poucos por mapa, então o teto é por partida.
    public const int MaxRegionBosses = 3;
    private static readonly HashSet<string> RegionKinds = ["boss", "lich", "dragon"];
    public const double RegionBossMinSeconds = 20; // o mais perto fica a centenas de metros da vila

    public static Result Check(JsonElement[][]? replay, int claimed, int claimedWave, int serverSeconds)
    {
        if (replay is null || replay.Length == 0) return new(false, 0, "Sem replay.");
        if (replay.Length > MaxEvents) return new(false, 0, "Replay grande demais.");
        long total = 0; double last = 0, lastWave = -MinWaveSeconds; int wave = 0;
        int lastCombo = 0, waveKills = 0, waveBosses = 0, regionBosses = 0, mult = 1; double multSince = 0, multTime = 0;
        var kills = new Queue<double>(); var combos = new Queue<double>(); var breaks = new Queue<double>();
        foreach (var ev in replay)
        {
            if (ev is null || ev.Length < 2 || ev[0].ValueKind != JsonValueKind.Number || ev[1].ValueKind != JsonValueKind.String) return new(false, total, "Evento malformado.");
            var t = ev[0].GetDouble();
            if (!double.IsFinite(t)) return new(false, total, "Evento malformado.");
            if (t < last - .001) return new(false, total, "Eventos fora de ordem.");
            if (t > serverSeconds + 5) return new(false, total, "Evento depois do fim da partida.");
            last = t;
            switch (ev[1].GetString())
            {
                case "k":
                    if (ev.Length < 4 || ev[2].ValueKind != JsonValueKind.String || !Points.TryGetValue(ev[2].GetString()!, out var p)) return new(false, total, "Inimigo desconhecido.");
                    var kind = ev[2].GetString()!;
                    if (ev[3].ValueKind != JsonValueKind.Number || !ev[3].TryGetInt32(out var combo)) return new(false, total, "Combo impossível.");
                    if (combo < 1 || combo > 500 || combo > lastCombo + 1) return new(false, total, "Combo impossível.");
                    lastCombo = combo;
                    if (BossKinds.Contains(kind))
                    {
                        var scheduled = wave >= MinBossWave && waveBosses == 0;
                        if (scheduled) waveBosses++;
                        else if (t < RegionBossMinSeconds || !RegionKinds.Contains(kind) || ++regionBosses > MaxRegionBosses) return new(false, total, "Chefe impossível nesta onda.");
                    }
                    if (++waveKills > 45 + Math.Max(1, wave) * 8) return new(false, total, "Inimigos demais nesta onda.");
                    // estilo (variar magias): 1 a 3, sempre em passos de 0,25
                    var style = ev.Length > 4 && ev[4].ValueKind == JsonValueKind.Number ? ev[4].GetDouble() : 1;
                    if (!double.IsFinite(style) || style < 1 || style > 3 || Math.Abs(style * 4 - Math.Round(style * 4)) > 1e-6) return new(false, total, "Estilo impossível.");
                    total += JsRound(p * (1 + (combo - 1) * .25) * style * mult);
                    if (!WithinRate(kills, t, MaxKillsPerSecond)) return new(false, total, "Inimigos derrotados rápido demais.");
                    break;
                case "c":
                    if (!WithinRate(combos, t, MaxCombosPerSecond)) return new(false, total, "Combos rápido demais.");
                    total += 50;
                    break;
                case "d":
                    if (!WithinRate(breaks, t, MaxBreaksPerSecond)) return new(false, total, "Destruição rápida demais.");
                    total += ev.Length > 2 && ev[2].ValueKind == JsonValueKind.String ? ev[2].GetString() switch { "b" => 25, "t" => 2, _ => 1 } : 1;
                    break;
                case "w":
                    if (ev.Length <= 2 || ev[2].ValueKind != JsonValueKind.Number || !ev[2].TryGetInt32(out var n) || n != wave + 1) return new(false, total, "Ondas fora de sequência.");
                    if (n > 1 && t - lastWave < MinWaveSeconds) return new(false, total, "Ondas rápido demais.");
                    wave = n; lastWave = t; waveKills = 0; waveBosses = 0; break;
                case "x":
                    if (ev.Length <= 2 || ev[2].ValueKind != JsonValueKind.Number || !ev[2].TryGetInt32(out var m) || m is not (1 or 2 or 4)) return new(false, total, "Multiplicador impossível.");
                    if (mult > 1) multTime += t - multSince;
                    mult = m; multSince = t; break;
                default: return new(false, total, "Tipo de evento desconhecido.");
            }
        }
        // eclipse dura 60 s e a lua de sangue só acontece à noite: pontos em dobro o jogo inteiro é fraude
        if (mult > 1) multTime += last - multSince;
        if (multTime > 60 + serverSeconds * .5) return new(false, total, "Pontos em dobro por tempo demais.");
        if (claimedWave > wave) return new(false, total, "Onda informada maior que a do replay.");
        var tolerance = Math.Max(30, total / 100); // 1% de folga (arredondamentos)
        if (Math.Abs(total - claimed) > tolerance) return new(false, total, $"Pontuação não bate com o replay (replay dá {total}).");
        return new(true, total, null);
    }
}
