using System.IO.Compression;

namespace ReinoArcano.Api.World;

// Onde não dá para andar. A grade vem do próprio jogo (node tools/smoke.mjs --walls grava Walls.g.cs); aqui ficam a leitura e a busca de caminho.
public static partial class Walls
{
    public const int N = 700; public const double Cell = 1.5; private const double Half = N * Cell / 2;
    private static readonly byte[] Bits = Unpack();
    private static byte[] Unpack() { using var z = new ZLibStream(new MemoryStream(Convert.FromBase64String(Packed)), CompressionMode.Decompress); var o = new MemoryStream(); z.CopyTo(o); return o.ToArray(); }
    private static int I(double v) => (int)Math.Floor((v + Half) / Cell);
    private static double C(int i) => (i + .5) * Cell - Half;
    private static bool Cellblocked(int i, int j) { if (i < 0 || j < 0 || i >= N || j >= N) return false; var k = j * N + i; return (Bits[k >> 3] >> (k & 7) & 1) != 0; }
    public static bool Blocked(double x, double z) => Data.InSky(x) ? !Data.OnSky(x, z) : Cellblocked(I(x), I(z)); // no céu, o que não é ilha é queda

    // linha reta livre? Anda de meio em meio quadrado
    public static bool Clear(double ax, double az, double bx, double bz)
    {
        var d = Math.Sqrt((bx - ax) * (bx - ax) + (bz - az) * (bz - az)); var n = (int)(d / (Cell * .5)); var stuck = Blocked(ax, az); // quem já está preso pode sair
        for (int k = 1; k <= n; k++) { var t = (double)k / n; var b = Blocked(ax + (bx - ax) * t, az + (bz - az) * t); if (!b) stuck = false; else if (!stuck) return false; }
        return true;
    }
    // parede de verdade no meio (mais de 2,2 m dela): raspar numa quina não conta
    public static bool Thick(double ax, double az, double bx, double bz)
    {
        var d = Math.Sqrt((bx - ax) * (bx - ax) + (bz - az) * (bz - az)); var n = (int)(d / .5); var run = 0;
        for (int k = 1; k < n; k++) { var t = (double)k / n; run = Blocked(ax + (bx - ax) * t, az + (bz - az) * t) ? run + 1 : 0; if (run >= 5) return true; } return false;
    }
    // o quadrado livre mais perto (o alvo pode estar encostado na parede)
    private static (int, int)? Open(int i, int j)
    {
        for (int r = 0; r <= 4; r++) for (int b = -r; b <= r; b++) for (int a = -r; a <= r; a++) if (Math.Max(Math.Abs(a), Math.Abs(b)) == r && !Cellblocked(i + a, j + b)) return (i + a, j + b);
        return null;
    }

    // A*: memória reaproveitada entre buscas. "stamp" evita limpar 490 mil casas a cada busca; lock protege testes paralelos
    private static readonly object pathGate = new();
    private static readonly float[] cost = new float[N * N]; private static readonly int[] from = new int[N * N], seen = new int[N * N]; private static int stamp;
    private static readonly PriorityQueue<int, float> open = new();
    private static readonly (int X, int Z, float C)[] Dirs = [(1, 0, 1), (-1, 0, 1), (0, 1, 1), (0, -1, 1), (1, 1, 1.42f), (1, -1, 1.42f), (-1, 1, 1.42f), (-1, -1, 1.42f)];
    public static List<(double X, double Z)>? Path(double ax, double az, double bx, double bz, int limit = 12000)
    {
        if (Open(I(ax), I(az)) is not { } s || Open(I(bx), I(bz)) is not { } g || s.Item1 < 0 || s.Item2 < 0 || s.Item1 >= N || s.Item2 >= N || g.Item1 < 0 || g.Item2 < 0 || g.Item1 >= N || g.Item2 >= N) return null;
        lock (pathGate)
        {
            stamp++; open.Clear(); int S = s.Item2 * N + s.Item1, G = g.Item2 * N + g.Item1; cost[S] = 0; from[S] = -1; seen[S] = stamp; open.Enqueue(S, 0);
            while (open.TryDequeue(out var c, out _) && limit-- > 0)
            {
                if (c == G) return Trim(c); int ci = c % N, cj = c / N;
                foreach (var (dx, dz, w) in Dirs)
                {
                    int i = ci + dx, j = cj + dz; if (i < 0 || j < 0 || i >= N || j >= N || Cellblocked(i, j) || dx != 0 && dz != 0 && (Cellblocked(ci + dx, cj) || Cellblocked(ci, cj + dz))) continue; // não corta quina
                    var k = j * N + i; var nc = cost[c] + w; if (seen[k] == stamp && cost[k] <= nc) continue;
                    seen[k] = stamp; cost[k] = nc; from[k] = c; int ex = Math.Abs(i - g.Item1), ez = Math.Abs(j - g.Item2); open.Enqueue(k, nc + Math.Max(ex, ez) + .42f * Math.Min(ex, ez));
                }
            }
            return null;
        }
    }
    // só guarda as esquinas: entre uma e outra dá para ir reto
    private static List<(double, double)> Trim(int c)
    {
        var all = new List<(double X, double Z)>(); for (int max = N * N; c >= 0 && max-- > 0; c = from[c]) all.Add((C(c % N), C(c / N))); all.Reverse();
        var o = new List<(double, double)>(); var at = 0;
        for (int k = 1; k < all.Count; k++) if (k == all.Count - 1 || !Clear(all[at].X, all[at].Z, all[k + 1].X, all[k + 1].Z)) { o.Add(all[k]); at = k; }
        if (o.Count == 0) o.Add(all[^1]); return o;
    }
}
