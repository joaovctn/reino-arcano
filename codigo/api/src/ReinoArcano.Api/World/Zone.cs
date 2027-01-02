namespace ReinoArcano.Api.World;

// ---------- a simulação ----------
// Uma única linha de execução (o laço em WorldService) mexe neste objeto; por isso não há nenhum lock aqui.
// Nada de banco, rede ou relógio do sistema: o tempo entra por Tick(dt) e o que os jogadores precisam saber
// sai em Player.Ev. É o que permite testar uma luta inteira em milissegundos.

public abstract record Cmd;
public record MoveCmd(double X, double Z, double Yaw) : Cmd;
public record CastCmd(string Skill, double Yaw) : Cmd;
public record HitCmd(int[] Ids) : Cmd;
public record PotionCmd(string Kind) : Cmd;
public record EquipCmd(string Uid) : Cmd;
public record BuyCmd(string Id) : Cmd;
public record SellCmd(string Uid) : Cmd;
public record QuestCmd : Cmd;
public record StanceCmd(string Stance) : Cmd;
public record ChatCmd(string Text) : Cmd;
public record RespawnCmd(bool Near = false) : Cmd;
public record ActCmd(string What, string[] Args) : Cmd; // grupo, forja, mercado, clã… (Zone.Social.cs, Zone.Growth.cs, Zone.Events.cs)

public class Window { public required Skill S; public string? Fx; public bool Counted; public double Until; public int Left; public Dictionary<int, (int N, double T)> Per = []; }

public class Player(int id, int account, string name, Character c)
{
    public readonly int Id = id, Account = account; public readonly string Name = name; public readonly Character C = c;
    // a marca da classe (Zone.Sign.cs)
    public double Venge, VengeAt, CoverTold, MovedAt, SX, SZ, SteadyTold, BloodT, BurstUntil, BurstMul = 1, CircleX, CircleZ, CircleUntil, CircleMul = 1; public int CircleInst; public string? BurstSkill;
    public readonly List<(string E, double T)> Elems = []; public readonly List<(int Id, double X, double Z, double Until, int Inst)> Traps = [];
    public double CampX, CampZ, CampUntil, CampAt, CampTold = -99; // fogueira (Zone.Camp.cs)
    public double RiskT, RiskX, RiskZ, RiskPX, RiskPZ, StashAt, StashX, StashZ, SpoilEnd; public bool RiskFled; // terra de risco (Zone.Risk.cs): último lugar pisado lá dentro, posição do passo anterior e a guarda na fogueira em andamento
    public Recording? Rec; public Replay? Echo; // gravar e refazer a luta contra o chefe (Zone.Ghost.cs)
    public double NoteAt; // recados (Zone.Notes.cs)
    public double ChainTold; public int BoneN; // rodízio do exército (Zone.Army.cs)
    public double DodgeAt = -99, SlipAt; // esquiva no último instante (Zone.Bond.cs)
    public double BondV, BondAt = -99, TeamT; public int BondTold, BondMateTold; // elo da dupla (Zone.Bond.cs)
    public int Lifting; public double LiftT; // levantar o parceiro caído (Zone.Revive.cs)
    public double X = c.X, Z = c.Z, Yaw, Hp = c.Hp <= 0 ? c.MaxHp : Math.Min(c.Hp, c.MaxHp), Mp = 100, Budget = Zone.MoveCap, InvulnT = 3, HurtT = 99, PotT, ChatT, ReportT;
    public Brain? Brain; public int HomeIn, BondFrom; public bool Dead, Dirty, Mounted; public int Ver = 1, Moving, Inst, Strike; public double Stam = 100;
    public Vault Vault = new(); public double CalledAt = -99; public Party? Party; public Trade? Trade; public int ArenaFrom, FriendFrom; public double AwayAt = -1, HoldAt, LookAt; public string HoldSk = ""; public double SwingAt, LanceUntil = -1, RideHurt, RideHitT, SmashAt; public readonly HashSet<int> Speared = []; public double StunT, StunImm, SlowT, SlowImm; public int CcN; public double CcUntil = -9; /* v167: controles seguidos de outro jogador (Zone.Daze) */ public double FoughtT = -99, SoulsT; public int Souls; public double GatherT; public int GatherN, InvitedBy, ClanInvite, TradeFrom;
    public readonly Dictionary<string, double> Ready = [], Buffs = [];
    public readonly List<Window> Windows = []; public readonly List<(BagItem B, int Pay)> Sold = []; public List<(string Id, double End, int N)>? FxSent; public double MeterAt, MeterSeen, ScoutAt;
    public readonly List<object[]> Ev = [];
    public readonly Dictionary<int, int> KnownP = []; public readonly HashSet<int> KnownM = [];
    public bool MeChanged = true; public int ShotN; public double LX = c.X, LZ = c.Z, Vx, Vz, Turn, LeapAt, ParryT = -9, ParryAt, PetAt, SoarAt, SoarTold, PuzAt = -9, ShotAt = -9, Riposte = -9, PingAt, StubbornAt; public Fight? Fight;
    public int Imp; public double ImpAt = -9, ImpFrac; public bool ImpHurt; /* v174: ímpeto (0–5, não persiste), quando subiu por último, a sobra do bônus de maestria e se apanhou desde o último abate */
    public bool Safe => X * X + Z * Z < Data.SafeR * Data.SafeR || Inst == 0 && Data.InHaven(X, Z); public double GestAt, ChargeAt, ShellAt; public readonly List<double> KinTok = []; /* fichas de ataque: especiais sendo preparados contra ele (Zone.Families.cs) */ public readonly Dictionary<string, int> Bless = []; public string[] Offer = []; public Training? Train; public PuzzleRun? Puz; public (double X, double Z) Perch;
    public void Say(params object[] e) { if (Ev.Count < 400) Ev.Add(e); }
}

public class Mob
{
    public required int Id; public required Species S; public string? Title; public string[]? Affix; public required Camp Camp; public required double MaxHp, Dmg; public required int Lv; public double Scale = 1;
    public double X, Z, Yaw, Hp, HomeX, HomeZ, GoalX, GoalZ, Think, AtkCd, WindT, StunT, SlowT, RespawnT, SpecialT = 6;
    public int State, TargetId, Inst, Turn, Phase = 1; public bool Temp; // Temp: não renasce (masmorra, invasão, ajudantes de chefe)
    public readonly Dictionary<string, (double Until, int By, string Cls, double Dps, double Next)> Fx = [];
    public List<(double X, double Z)>? Way; public double WayT, LostT, WayX, WayZ; public double ComboT, March; // 0 parado · 1 anda · 2 persegue · 3 armando o golpe · 4 volta para casa
    public List<(double X, double Z)>? Slam;
    public readonly Dictionary<int, double> Threat = [];
    public bool Alive => Hp > 0; public bool Boss => Camp.BossName is not null;
    public string? Job; public bool Broken; public LeapRun? Leap; public MechRun? Mech; public Mob? CastOn; public double LeapCd = 2, CastT, CastHit, ShotT, JobT = 2, GuardHit, MechCd = Tactics.MechFirst; // táticas (Zone.Tactics.cs)
    public int TauntBy; public double TauntT; // provocado por um guerreiro: ataca ele enquanto durar. Fica fora de Threat, que decide quem recebe a recompensa
    public double Cap = double.MaxValue; public double Full => Math.Min(MaxHp, Cap); // na masmorra, quem levou dano só recupera metade dele quando a luta para
    public bool Poor; // gêmeo que se levantou: não paga de novo
    public double Poise, PoiseTold, PoiseAt, BrokenT = -9; public int Breaks; public readonly HashSet<int> Execs = []; // postura (Zone.Poise.cs)
    public int Rank, Victims; public string Given = ""; public double GrudgeT, SawAt = -99; public (double MaxHp, double Dmg, int Lv, double Scale, Species S)? Origin; public readonly HashSet<int> Prey = []; public readonly List<string> Knows = []; public readonly Dictionary<string, double> Pains = []; // rancor (Zone.Wild.cs)
    public string? ChainOf; public int ChainBy; public double ChainT, ChainFired, HornHp, ShellHp; public bool HornOff, ShellOff; // sequências e partes (Zone.Chain.cs)
    public bool GhostOn; // já há um eco nesta luta
    public int AuraBy, LastBy, BrokeBy; public double LastT = -99; // quem acendeu o elemento e quem bateu por último (Zone.Bond.cs)
    public string? Aura; public double AuraT, ReactAt; // elemento no corpo e a próxima reação (Zone.React.cs)
    public Player? Body; // arena: este "monstro" é um jogador
    public string? Risk; /* v170: acampamento em terra de risco (id da área) */ public string? Kin; public bool Heavy; public int KinOn; public readonly Dictionary<int, (string Arm, double Dmg)> ArmBy = []; /* v168: com que tipo de arma cada jogador causou a maior parte do dano (Zone.Maestria.cs) */ public double KinCd = Data.BruteFirst, HeavyAt, ZoneT, ZoneX, ZoneZ, ZoneCd = Data.ZoneFirst, FuryT = -9, GuardDownT = -9, TiredT = -9, OpenT = -9, Fled; // a assinatura da família (Zone.Families.cs); Kin nulo = monstro sem assinatura
    public int GapBy; public double GapT = -9, GapAt = -99; /* v174: brecha aberta (para quem, até quando) e quando abriu a última (teto de uma a cada 4 s por monstro) */
    public double Reach => 1.9 + S.Radius * Scale;
}

public partial class Zone
{
    public const double MoveRate = 24, MoveCap = 48, MountRate = Data.RunBase * 1.5; // m/s sustentados (corrida + bônus) e folga para dash/teleporte curto
    private readonly Random rng;
    public readonly Dictionary<int, Player> Players = [];
    public readonly List<Mob> Mobs = [];
    public double Now { get; private set; }
    private int seq; private readonly Dictionary<int, Mob> byId = [];
    public event Action<Player>? Checkpoint; // algo valioso mudou: vale gravar já

    public Zone(int seed = 0)
    {
        rng = seed == 0 ? new Random() : new Random(seed); if (seed != 0) HourFixed = .5; // com semente (testes) é sempre meio-dia: a hora de verdade mudaria o resultado
        foreach (var c in Data.Camps) for (int i = 0; i < c.Count; i++)
        {
            var s = c.Mob == Data.Dummy ? Data.DummyKind : Data.MobById[c.Mob]; var lv = c.Lv > 0 ? c.Lv : s.Lv;
            var m = new Mob { Id = ++seq, S = s, Camp = c, Lv = lv, MaxHp = s.Hp * c.HpMul, Dmg = s.Dmg * (c.BossName is null ? 1 : 1.6), Scale = c.Scale };
            if (c.BossName is null) { m.MaxHp = Math.Round(m.MaxHp * Data.WildHp(lv)); m.Dmg *= Data.WildDmg(lv); if (c.Lv > 0) { m.MaxHp = Math.Round(m.MaxHp * Scale(lv, s.Id)); m.Dmg *= Scale(lv, s.Id); } if (Data.RiskOfCamp(c) is { } ra) { m.Risk = ra.Id; m.MaxHp = Math.Round(m.MaxHp * Data.RiskHpK); m.Dmg *= Data.RiskDmgK; } } // v170: em terra de risco, mais duros
            if (c.BossName is null && Tactics.PackJobs.TryGetValue(c.Mob, out var jobs) && i < jobs.Length) GiveJob(m, jobs[i]);
            if (c.BossName is null && c.Mob != Data.Dummy) { if (m.Job is null && !Tactics.PackJobs.ContainsKey(c.Mob) && Data.FamilyJobs.TryGetValue(c.Mob, out var fj) && i < fj.Length) GiveJob(m, fj[i]); m.Kin = Data.KinOf(s.Id, m.Job); } // só aqui: o que nasce em masmorra, raide, invasão ou caçada não tem assinatura
            Place(m); Mobs.Add(m); byId[m.Id] = m;
        }
    }
    private void Place(Mob m)
    {
        for (int tries = 0; tries < 12; tries++) // nunca dentro de uma parede
        {
            var a = rng.NextDouble() * Math.Tau; var r = m.Camp.R * Math.Sqrt(rng.NextDouble());
            m.X = m.HomeX = m.GoalX = m.Camp.X + Math.Cos(a) * r; m.Z = m.HomeZ = m.GoalZ = m.Camp.Z + Math.Sin(a) * r; if (!Walls.Blocked(m.X, m.Z)) break;
        }
        m.Hp = m.MaxHp; m.Phase = 1; m.Fx.Clear(); m.ArmBy.Clear(); m.State = 0; m.TargetId = 0; m.StunT = m.SlowT = m.WindT = 0; m.Threat.Clear(); m.Slam = null; m.SpecialT = 6; m.Pains.Clear(); ResetTactics(m); m.Yaw = rng.NextDouble() * Math.Tau;
    }
    public static double Dist(double ax, double az, double bx, double bz) => Math.Sqrt((ax - bx) * (ax - bx) + (az - bz) * (az - bz));

    public void Join(Player p) { Players[p.Id] = p; RestIn(p); RiskJoin(p); ClaimMail(p); Remember(p.C); TurnAbyss(); Crown(p); TurnWeekly(); WeekCrownFor(p); TurnSeason(); Laurel(p); ReadLetters(p); NotesTo(p); Formed(p); RankUp(p); TellCity(p); SendMe(p); foreach (var o in Players.Values) if (o != p) o.Say("sys", $"{p.Name} entrou no reino."); }
    public void Leave(int id)
    {
        if (!Players.Remove(id, out var p)) return;
        if (MatchOf(p) is { } mt) { if (mt.Vale) ValeQuit(p, mt); else Forfeit(p, mt); } DropValeQ(p); if (p.HomeIn != 0) GoOut(p); queue.RemoveAll(q => q.Contains(p)); CancelTrade(p); LeaveParty(p); RiskLeave(p); RestOut(p); StorePos(p); foreach (var m in Mobs) { m.Threat.Remove(id); if (m.TargetId == id) m.TargetId = 0; }
    }
    public static void StorePos(Player p) { if (p.SoarAt > 0) (p.X, p.Z) = p.Perch; (p.C.X, p.C.Z) = p.Dead || p.Inst != 0 ? (Data.SpawnX, Data.SpawnZ) : (Math.Round(p.X, 1), Math.Round(p.Z, 1)); p.C.Hp = p.Dead ? -1 : Math.Round(p.Hp); }

    // ---------- pedidos dos jogadores: cada um é conferido antes de valer ----------
    public void Handle(Player p, Cmd cmd)
    {
        switch (cmd)
        {
            case MoveCmd m: Move(p, m); break;
            case CastCmd c: Cast(p, c); break;
            case HitCmd h: Hit(p, h.Ids); break;
            case PotionCmd c: Potion(p, c.Kind); break;
            case EquipCmd c: Equip(p, c.Uid); break;
            case BuyCmd c: Buy(p, c.Id); break;
            case SellCmd c: Sell(p, c.Uid); break;
            case QuestCmd: Talk(p); break;
            case StanceCmd c: if (MatchOf(p) is not null) p.Say("msg", "Não dá para trocar de arma no meio da partida."); else if (Data.CanArm(p.C, c.Stance)) { p.C.Stance = c.Stance; p.Ver++; p.Dirty = true; SendMe(p); } break;
            case ChatCmd c: Chat(p, c.Text); break;
            case ActCmd a: Act(p, a.What ?? "", a.Args ?? []); break;
            case RespawnCmd { Near: true }: ReviveNear(p); break;
            case RespawnCmd: if (p.Dead && MatchOf(p) is null) { p.Dead = false; if (runs.TryGetValue(p.Inst, out var deep) && deep.Kind == "abismo" && !deep.Done) deep.Left -= AbyssFall; (p.X, p.Z) = Revive(p); p.Hp = p.C.MaxHp; p.Mp = 100; p.InvulnT = 3; p.Budget = MoveCap; if (p.Inst != 0) p.Say("fix", p.X, p.Z, Math.PI); else p.Say("fix", p.X, p.Z); SendMe(p); } break;
        }
    }

    private void Move(Player p, MoveCmd m)
    {
        if (p.Dead || !double.IsFinite(m.X) || !double.IsFinite(m.Z) || !double.IsFinite(m.Yaw)) return;
        var d = Dist(p.X, p.Z, m.X, m.Z);
        if (p.HomeIn != 0) { if (!InRoom(p, m.X, m.Z)) { p.Say("fix", Math.Round(p.X, 2), Math.Round(p.Z, 2)); return; } }
        else if (MatchOf(p) is { Vale: true }) { if (Math.Abs(m.X - ArenaX) > Data.ValeW + 1 || Math.Abs(m.Z - ArenaZ) > Data.ValeD + 1) { p.Say("fix", Math.Round(p.X, 2), Math.Round(p.Z, 2)); return; } }
        else if (MatchOf(p) is not null) { if (Dist(m.X, m.Z, ArenaX, ArenaZ) > ArenaR + 1) { p.Say("fix", Math.Round(p.X, 2), Math.Round(p.Z, 2)); return; } }
        else if (p.Inst != 0 && runs.TryGetValue(p.Inst, out var run) && m.Z > run.GateZ) { p.Say("fix", Math.Round(p.X, 2), Math.Round(Math.Min(p.Z, run.GateZ - 1), 2)); return; } // a grade ainda está fechada
        else if (p.Inst != 0 && (Math.Abs(m.X - Data.CryptX + 14) > 32 || Math.Abs(m.Z - Data.CryptZ - 50) > 64)) { p.Say("fix", Math.Round(p.X, 2), Math.Round(p.Z, 2)); return; } // as paredes da cripta
        var sky = p.Inst == 0 && Data.InSky(p.X); if (d > p.Budget || (sky ? !Data.OnSky(m.X, m.Z, .6) && !MayFly(p, m) : Math.Abs(m.X) > Data.Edge + 1 || Math.Abs(m.Z) > Data.Edge + 1)) { p.Say("fix", Math.Round(p.X, 2), Math.Round(p.Z, 2)); return; } // andou mais do que as pernas permitem: volta
        p.Budget -= d; p.X = m.X; p.Z = m.Z; p.Yaw = Math.IEEERemainder(m.Yaw, Math.Tau); if (d > .05) p.Moving = 3;
    }

    private void Cast(Player p, CastCmd c)
    {
        if (p.Dead || p.StunT > 0 || Aloft(p) || MatchOf(p) is { State: not 1 } || c.Skill is null || !Data.Skills.TryGetValue(c.Skill, out var s) || s.Cls != p.C.Cls || Data.Retired.Contains(s.Id)) return;
        if (!Data.Open(p.C, s.Id) && MatchOf(p) is null) { p.Say("no", s.Id, "lv"); return; }
        if (Data.Supreme.Contains(s.Id) && MatchOf(p) is not null) { p.Say("no", s.Id, "arena"); return; } // o X1 foi nivelado sem as supremas
        var path = PathOf(p, s.Id); var ms = MasterOf(p, s.Id); s = Tuned(p.C, Legendary(Mastered(Evolved(s, path), ms), LegendFor(p, s.Id))); /* v168: por último, a variação de maestria do tipo de arma na mão */ if (p.Mounted) Mount(p, false);
        if (Now < p.Ready.GetValueOrDefault(s.Id) - .12) { p.Say("no", s.Id, "cd"); return; } // 0,12 s de folga para a oscilação da internet
        var held = HoldLevel(p, s.Id); while (held > 0 && p.Mp < Math.Min(100, s.Cost * Data.HoldCost[held]) - .5) held--; /* sem mana para o nível: sai no que der, em vez de não sair */ if (held > 0) s = s with { Mult = s.Mult * Data.HoldMul[held], Cost = Math.Min(100, s.Cost * Data.HoldCost[held]) };
        if (p.Mp < s.Cost - .5 && !BloodPay(p, ref s)) { p.Say("no", s.Id, "mp"); return; }
        if (s.Id.StartsWith("basic_")) s = Data.Armed(p.C, s);
        if (s.Id == "basic_arrow" && Active(p, "eagle") && MasterOf(p, "eagle_eye") is not null) s = s with { Targets = 6 }; // Tiro Certeiro
        var speed = 1.0 * (p.C.Has("haste") ? .92 : 1) * (s.Id == "basic_arrow" && Active(p, "gust") ? .7 : 1);
        p.Ready[s.Id] = Math.Max(Now, p.Ready.GetValueOrDefault(s.Id)) + s.Cd * speed * (1 - Enc(p, "agilidade") - SetV(p, "cd")) * (1 - Math.Min(.36, BlessV(p, "pressa"))) * (Rule(p.Inst, "febre") ? .6 : 1) * TalentHaste(p, s.Id) * (1 - MstNum(p, "cd")) * Elx(p, "elx_vento", .92) * (Echoes(p, s) ? 0 : 1); // soma a partir da hora certa: adiantar-se não acumula
        p.Mp = Math.Clamp(p.Mp - s.Cost + s.Gain + (s.Id == "storm" ? 6 : 0), 0, 100); // o golpe básico do Mago também devolve energia, como o das outras classes
        if (s.Id is "basic_arrow" or "basic_shadow") { p.ShotN = Now - p.ShotAt > 2.6 ? 1 : p.ShotN % 3 + 1; p.ShotAt = Now; if (p.ShotN == 3 && MatchOf(p) is null) s = s with { Mult = s.Mult * Data.StrongShot, Targets = Math.Max(s.Targets, s.Id == "basic_shadow" ? 4 : 1) }; } // o terceiro tiro da série (no X1 é só desenho: a conta de lá foi feita sem ele)
        p.Yaw = double.IsFinite(c.Yaw) ? Math.IEEERemainder(c.Yaw, Math.Tau) : p.Yaw;
        if (s.Buff is not null) p.Buffs[s.Buff] = Now + s.BuffT; SpecCast(p, s); SignCast(p, s); RecCast(p, s);
        if (s.Id == "shield_wall") foreach (var o in Mobs) if (o.Alive && o.Body is null && o.Inst == p.Inst && o.State != 4 && Dist(o.X, o.Z, p.X, p.Z) < TauntR) { o.TauntBy = p.Id; o.TauntT = Now + 6; o.Threat.TryAdd(p.Id, 1); }
        if (s.Id == "blink") { p.Budget = Math.Max(p.Budget, BlinkR); if (ms is not null) p.InvulnT = Math.Max(p.InvulnT, .8); } // o salto cabe no passo seguinte
        if (ms is not null) switch (s.Id)
        {
            case "war_war_cry": foreach (var k in p.Ready.Keys.ToArray()) if (k != s.Id) p.Ready[k] -= 3; break;
            case "arc_wind_step": p.Buffs["gust"] = Now + 6; break;
            case "heal": p.SlowT = 0; p.Buffs["ward"] = Math.Max(p.Buffs.GetValueOrDefault("ward"), Now + 2); break;
            case "dk_necro_pact": p.Buffs["oath"] = Now + 8; break;
        }
        if (s.Mult <= 0 && Now - p.FoughtT < 8) Practice(p, s.Id); // defesa e reforço não acertam ninguém: treinam quando usados em luta (antes nunca passavam do nível 1)
        if (s.Heal > 0) Heal(p, p.C.MaxHp * s.Heal);
        if (s.Id == "heal") foreach (var o in Mates(p)) { Heal(o, o.C.MaxHp * s.Heal * .7); o.Say("healed", p.Name); } // cura em área: o grupo perto recebe 70%
        if (s.Id == "raise_dead" && ArmyUp(p)) Sacrifice(p); // os mortos velhos explodem antes de os novos subirem
        if (s.Mult > 0) { var left = s.Ticks >= 20 ? s.Ticks * (ms is not null && s.Id == "raise_dead" ? 3 : 2) : Math.Max(s.Targets, 1) * s.Ticks; p.Windows.Add(new Window { S = s, Fx = Leaves(p, s, path), Until = Now + s.Window, Left = left }); if (p.Windows.Count > 24) p.Windows.RemoveAt(0); }
        Near(p.X, p.Z, p.Inst, o => { if (o != p) o.Say("cast", p.Id, s.Id, Math.Round(p.Yaw, 2), (path?.Key ?? "") + (ms is not null ? "m" : "") + (LegendFor(p, s.Id) is { } sl && Data.LegendOfSky.ContainsValue(sl.Perk) ? "l" : ""), held, CastTrait(p, s.Id)); }); // "am" = caminho a com a forma mestre: os outros veem o mesmo desenho
    }

    private IEnumerable<Player> Mates(Player p) => (MatchOf(p) is { } m ? m.Teams.First(t => t.Contains(p)) : p.Party?.Members ?? []).Where(o => o != p && !o.Dead && o.Inst == p.Inst && Dist(o.X, o.Z, p.X, p.Z) < HealR);
    private const double HealR = 20, BlinkR = 36;
    private const double TauntR = 18; // o mesmo alcance do modo solo (raid_systems_calc.js)
    private bool Active(Player p, string buff) => p.Buffs.GetValueOrDefault(buff) > Now;
    // O jogo diz "a lâmina passou por estes monstros". O servidor confere se existe um lançamento aberto que
    // alcance cada um, quantas vezes esse lançamento já o atingiu — e só então calcula o dano, com os números dele.
    private void Hit(Player p, int[] ids)
    {
        if (p.Dead || ids is null) return;
        p.Windows.RemoveAll(w => w.Until < Now || w.Left <= 0);
        foreach (var id in ids.Distinct().Take(24))
        {
            if (!byId.TryGetValue(id, out var m) || !m.Alive || m.Inst != p.Inst) continue;
            var d = Dist(p.X, p.Z, m.X, m.Z) - m.S.Radius * m.Scale; Window? w = null;
            for (int i = p.Windows.Count - 1; i >= 0 && w is null; i--)
            {
                var o = p.Windows[i]; if (o.Left <= 0 || d > o.S.Range + 3) continue; // 3 m de folga: o monstro anda enquanto a mensagem viaja
                if (o.Per.TryGetValue(id, out var hit) && (hit.N >= o.S.Ticks || Now - hit.T < .15)) continue;
                if (hit.N == 0 && o.S.Ticks < 20 && o.Per.Count >= o.S.Targets) continue;
                w = o;
            }
            if (w is null) continue; if (p.Inst == 0 && !Data.FromAbove.Contains(w.S.Id) && Walls.Thick(p.X, p.Z, m.X, m.Z)) continue; // casa no meio: só o que cai do céu acerta
            var nth = w.Per.GetValueOrDefault(id).N; w.Left--; w.Per[id] = (nth + 1, Now); var real = m.S.Id != Data.Dummy; if (real) p.FoughtT = Now; if (real && !w.Counted) { w.Counted = true; Practice(p, w.S.Id); }
            Damage(p, m, w.S.Id == "basic_shadow" && w.Per.Count > 1 ? w.S with { Mult = w.S.Mult * .6 } : w.S, w.Fx, nth); // estilhaço da esfera: 60%
        }
    }

    private void Damage(Player p, Mob m, Skill s, string? fx, int nth = 0)
    {
        if (m.State == 4) { p.Say("dmg", m.Id, 0, 0, p.Id); return; } // voltando para casa: não leva dano (senão dá para matar chefe de longe)
        var stance = Data.ArmOf(p.C).Dmg;
        var crit = rng.NextDouble() < p.C.Def.Crit + (p.C.Has("king") ? .08 : 0) + (p.Buffs.GetValueOrDefault("eagle") > Now ? .45 : 0) + Enc(p, "precisao") + Gem(p, "topazio") + SetV(p, "crit") + CritOf(p) + MstNum(p, "crit") || p.ShotN == 3 && s.Id == "basic_arrow" && Spec(p, "atirador");
        if (Steady(p, s, nth) && m.Body is null) crit = true; // mira firme
        var gap = TakeGap(p, m, s, nth); if (gap) crit = true; // v174: brecha aberta por ele neste monstro: a técnica sai crítica e ampliada
        var dmg = p.C.Atk * s.Mult * stance * SignMul(p, m, s, fx, nth) * ChainMul(p, m, s, nth) * (m.Body is null ? 1 + (Data.Rank(p.C.Uses.GetValueOrDefault(s.Id)) - 1) * .05 : 1) * (.92 + rng.NextDouble() * .16) * (crit ? 1.8 : 1);
        var path = PathOf(p, s.Id); var ms = MasterOf(p, s.Id); var leg = LegendFor(p, s.Id);
        dmg *= Taken(m) * KinOpen(m) * (Active(p, "rage") ? 1.2 : 1) * Elx(p, "elx_forca", 1.12) * (Active(p, "oath") ? 1.25 : 1) * (p.SoulsT > Now ? 1 + .04 * p.Souls : 1) * (nth > 0 ? (ms?.Fade ?? 1) * (leg is { Echo: > 0 } ? leg.Echo : 1) : 1);
        if (p.Riposte > Now && m.Body is null) { p.Riposte = -9; if (!gap) dmg *= RiposteMul; crit = true; p.Say("riposte", m.Id); } /* contragolpe depois de aparar */ if (gap) dmg *= Data.GapMul; // v174: os dois no mesmo golpe não se multiplicam: vale a brecha (crítico x1,25), que é maior
        if (Has(m, "blindada") && !m.Fx.ContainsKey("expose")) dmg *= .7;
        if (ms is { Exec: true } && m.Hp < m.MaxHp * .35) dmg *= m.Body is null ? 2 : 1.3;
        if (m.Body is null) dmg *= Mastery(p, m, s) * MstDmg(p, s) * Data.Hunt(p.C.Cls) * Data.BeastMul(p.C.Beast.GetValueOrDefault(m.S.Id)); if (m.S.Id != Data.Dummy) dmg = Combo(p, m, s, dmg); if (!m.Alive) return; dmg = React(p, m, s, fx, dmg); if (!m.Alive) return; dmg = Guard(p, m, s, dmg, out var mark);
        if (s.Id.StartsWith("basic_") && (p.C.Has("flame3") || p.C.Has("venom")) && ++p.Strike % 3 == 0) fx ??= p.C.Has("venom") ? "poison" : "burn";
        var dot = (path?.Dot ?? 1) * (ms?.Dot ?? 1); if (fx is not null) Mark(p, m, fx, dot); if (ms?.Fx is { } extra) Mark(p, m, extra); if (leg?.Fx is { } lfx) Mark(p, m, lfx); if (Data.MstModOf(p.C, s.Id)?.Fx is { } vfx && vfx != fx) Mark(p, m, vfx);
        if (path is { Spread: > 0 } && fx is not null) foreach (var o in Mobs) if (o != m && o.Alive && o.Body is null && o.Inst == m.Inst && o.State != 4 && Dist(o.X, o.Z, m.X, m.Z) < path.Spread) { Mark(p, o, fx, dot); o.Threat.TryAdd(p.Id, 1); }
        if (ms is not null && s.Id == "soul_drain") { p.Souls = p.SoulsT > Now ? Math.Min(6, p.Souls + 1) : 1; p.SoulsT = Now + 8; }
        if (ms is not null && s.Id == "dk_abyss_chains" && !m.Boss && m.Body is null) { var far = Dist(p.X, p.Z, m.X, m.Z) - 2.4; if (far > 0 && (m.Inst != 0 || Walls.Clear(m.X, m.Z, p.X, p.Z))) { var k = Math.Min(far, 7) / (far + 2.4); m.X += (p.X - m.X) * k; m.Z += (p.Z - m.Z) * k; } } // Arrastar
        if (m.Body is not null) { if (nth == 0) Daze(m, s.Stun, p); /* só o primeiro golpe de cada lançamento controla: técnica de vários golpes não gasta duas vezes a resistência do alvo */ } else if (!m.Boss) { if (s.Stun > 0) m.StunT = Math.Max(m.StunT, s.Stun); } else if (s.Stun > 0) m.SlowT = Math.Max(m.SlowT, s.Stun);
        if (s.Slow > 0) { m.SlowT = Math.Max(m.SlowT, s.Slow); if (m.Body is not null) Hobble(m, s.Slow); }
        if (s.Id == "wave" && m.Body is not null) Hobble(m, 3); // a onda empurra: em jogador, vira lentidão. É a defesa do Mago contra quem gruda
        // chama os companheiros: mexeu com um, mexeu com a matilha
        if (m.State is 0 or 1) foreach (var o in Mobs) if (o != m && o.Alive && o.Inst == m.Inst && o.Camp == m.Camp && o.State is 0 or 1 && Dist(o.X, o.Z, m.X, m.Z) < 9) o.Threat.TryAdd(p.Id, 1);
        var leech = p.C.Def.Leech + s.Leech + (p.C.Has("leech") ? .06 : 0) + Enc(p, "sede") + SetV(p, "leech") + BlessV(p, "sede") + Tal(p, "sede"); if (leech > 0) Heal(p, (m.Body is null ? Math.Min(dmg, m.Hp) : p.C.MaxHp * Share(p, dmg, s.Id)) * leech, false);
        dmg *= Remembered(m, s.Id); if (nth == 0 && m.Knows.Contains(s.Id)) Near(m.X, m.Z, m.Inst, o => o.Say("knows", m.Id)); Study(m, s.Id, dmg);
        if (nth == 0 && m.Body is null && Shoves.Contains(s.Id)) Shove(p, m, 2.6); if (!m.Alive) return;
        dmg = Opening(p, m, s, dmg, nth); KinStruck(p, m, s, nth); Strike(p, m, dmg, mark != 0 ? mark : crit ? 1 : 0, s.Id); Unbalance(p, m, 4 * dmg / Math.Max(1, p.C.Atk) * Data.ArmOf(p.C).Poise, dmg);
    }
    // todo dano passa por aqui: golpe, veneno, fogo, espinhos e explosão de combo
    private void Strike(Player p, Mob m, double raw, int kind, string by)
    {
        if (!m.Alive || m.State == 4) return; if (m.S.Id == Data.Dummy) { var td = Math.Max(1, Math.Round(raw)); Train(p, m, td, by); Near(m.X, m.Z, m.Inst, o => o.Say("dmg", m.Id, td, kind, p.Id)); return; } if (m.Body is not null) { Duel(p, m, raw, kind, by); return; }
        if (Shielded(m)) { p.Say("dmg", m.Id, 0, 8, p.Id); return; } raw *= RaidMul(p, m, by) * HeartMul(m); if (WeekRun(m.Inst) is not null) { if (WeekRules.Contains("vidro")) raw *= 1.6; if (WeekRules.Contains("sangria")) Heal(p, Math.Min(raw, m.Hp) * .05, false); }
        raw *= Boon(p, "cinza", .015) * (1 + BlessV(p, "furia")) * (m.Fx.ContainsKey("burn") ? 1 + SetV(p, "burn") : 1); if (Absorb(p, m, raw)) return;
        BondHit(p, m); GhostTouch(p, m); PartHit(p, m, raw); var dmg = Math.Min(Math.Max(1, Math.Round(raw)), m.Hp); m.Hp -= dmg; Dealt(p, by, dmg); Tally(p, dmg, 0); ArmTally(p, m, dmg); RiftHit(p, m, dmg);
        if (m.CastT > 0 && (m.CastHit += dmg) > m.MaxHp * Tactics.HealBreak) Silence(m, p); else if (m.ZoneT > 0 && (m.CastHit += dmg) > m.MaxHp * Tactics.HealBreak) CutZone(m, p);
        m.Threat[p.Id] = m.Threat.GetValueOrDefault(p.Id) + dmg * (p.C.Stance == "sword_shield" && p.C.Cls == "warrior" ? 1.6 : 1) * (Spec(p, "guardiao") ? 2 : 1);
        Near(m.X, m.Z, m.Inst, o => o.Say("dmg", m.Id, dmg, kind, p.Id));
        if (Has(m, "espinhosa") && kind is not (2 or 3 or 4) && !p.Safe && p.InvulnT <= 0) Wound(p, Math.Min(dmg * .08, p.C.MaxHp * .04), m, "espinhos");
        if (!m.Alive) { SpecKill(m); Die(m); ImpKill(p, m); } else if (m.Boss) Phases(m);
    }

    private void Die(Mob m)
    {
        Kills++; CartFell(m); m.RespawnT = m.Camp.RespawnS * (.8 + rng.NextDouble() * .4); m.State = 0; m.Slam = null; m.Leap = null; m.CastT = m.ShotT = 0; DropMech(m); KinDrop(m, Credit(m)); KinFell(m);
        Near(m.X, m.Z, m.Inst, o => o.Say("die", m.Id)); Plague(m); GhostSave(m); m.Fx.Clear();
        // quem causou 10% ou mais do dano recebe a recompensa inteira, e o grupo dele por perto também:
        // ajudar nunca é pior do que caçar sozinho, e o curandeiro do grupo não fica sem nada
        var winners = new HashSet<Player>();
        var prey = m.Camp.Id == "presa";
        foreach (var (pid, thr) in m.Threat) if (Players.TryGetValue(pid, out var c) && thr >= m.MaxHp * (prey ? .03 : .10)) { winners.Add(c); if (c.Party is not null) foreach (var f in c.Party.Members) winners.Add(f); }
        if (m.Poor) winners.Clear(); var big = m.Boss && m.Camp.Id != "gemeo";
        winners.RemoveWhere(w => w.Dead || w.Inst != m.Inst || Dist(w.X, w.Z, m.X, m.Z) > Data.View);
        foreach (var p in winners)
        {
            var k = Data.ThreatReward(m.Lv - p.C.Level); if (k > 1 && m.Threat.GetValueOrDefault(p.Id) < m.MaxHp * (prey ? .03 : .10)) k = 1; // v167: a recompensa anda com a cor do monstro (WorldData.Threat.cs); o bônus do perigoso é só de quem lutou, não de quem foi carregado
            var rested = Rested(p, m); if (m.Threat.GetValueOrDefault(p.Id) >= m.MaxHp * (prey ? .03 : .10)) MstKilled(p, m, big, prey); // v168: maestria é de quem LUTOU, no tipo de arma que mais usou neste monstro
            if (p.Party is { Members.Count: > 1 } pt) k *= 1 + .1 * Math.Min(3, pt.Members.Count(winners.Contains) - 1); // caçar junto rende 10% a mais por amigo
            var lvK = Math.Max(1, m.Lv / (double)m.S.Lv); var carried = RiskCarried(p, m, prey); // v172: parceiro de grupo parado FORA da terra de risco: XP sim, ouro e material não
            var gold = (int)Math.Max(1, Math.Round(m.S.Gold * lvK * (big ? 14 : prey ? 8 : 1) * (1 + Enc(p, "cacador") + SetV(p, "gold") + Tal(p, "faro")) * AbyssK(p) * HallK(p) * Boon(p, "trilha", .04) * (.8 + rng.NextDouble() * .4) * k));
            if (!carried) { KillGold(p, gold); p.Say("gold", gold, m.Id); } p.C.Kills++; BeastKill(p, m); FindGem(p, m, big, prey); p.Dirty = true;
            if ((int)Math.Round(m.S.Xp * lvK * (big ? 9 : prey ? 6 : 1) * k * WeekXp(p) * AbyssK(p) * HallK(p)) is > 0 and var xp) GiveXp(p, xp + (rested ? RestSpend(p, xp) : 0)); /* v175: o ÚNICO lugar em que o fôlego dobra XP (Zone.Rest.cs) */ if (SetV(p, "killheal") is > 0 and var kh) Heal(p, p.C.MaxHp * kh); FacKill(p, m, big);
            if (big)
            {
                p.C.Bosses++; ClanScore(p, 10); RankUp(p); if (Data.BossDrop.TryGetValue(m.Camp.Id, out var bd) && rng.NextDouble() < .5) Loot(p, bd); p.C.HpPots = Math.Min(Data.MaxPotions, p.C.HpPots + 2);
            }
            else { foreach (var (mob, item, chance) in Data.Drops) if (mob == m.S.Id && rng.NextDouble() < chance) { if (!(carried && Data.IsTop(item))) Loot(p, item); break; } if (rng.NextDouble() < .10) p.C.HpPots = Math.Min(Data.MaxPotions, p.C.HpPots + 1); }
            if (!carried) MatDrop(p, m, big); NightReward(p, m); GrudgeReward(p, m); Progress(p, m); SendMe(p); if (big) Report(p, "boss", m.Camp.BossName!); if (prey) PreyReward(p, m);
        }
        if (big && winners.Count > 0) HallFeat(m, winners);
        if (m.Boss && m.Inst == 0) foreach (var o in Players.Values) o.Say("sys", $"{m.Camp.BossName} caiu!");
        if (prey) PreyFell(m); GrudgeFell(m); CityFeat(m); Fallen(m); m.Threat.Clear(); // nesta ordem: Fallen precisa saber quem lutou
    }

    private void Progress(Player p, Mob m)
    {
        Trial(p, m.Boss ? "boss:" + m.Camp.Id : m.S.Id); if (m.Job is not null) Trial(p, "job:" + m.Job); if (m.Boss) Deed(p, m.Camp.Id);
        if (m.Camp.Id == "glacius" && rng.NextDouble() < .30) GiveItem(p, Data.LegendOfBoss[p.C.Cls]);
        if (m.Camp.Id == "azhurel" && rng.NextDouble() < .35 || m.S.Lv > 100 && !m.Boss && m.Inst == 0 && rng.NextDouble() < .002) GiveItem(p, Data.LegendOfSky[p.C.Cls]);
        if (p.C.BountyMob == m.S.Id && !m.Boss && p.C.BountyN < p.C.BountyCount && ++p.C.BountyN == p.C.BountyCount) p.Say("msg", "Contrato cumprido! Volte ao Capitão Varek.");
        if (p.C.QuestN < 0 || p.C.Quest >= Data.Quests.Length) return;
        var q = Data.Quests[p.C.Quest]; if (q.Mob == "boss:mundial") return; var ok = q.Mob.StartsWith("boss:") ? m.Boss && m.Camp.Id == q.Mob[5..] : !m.Boss && m.S.Id == q.Mob;
        if (ok && p.C.QuestN < q.Count && ++p.C.QuestN == q.Count) p.Say("quest", "ready", q.Id);
    }
    public void GiveXp(Player p, int xp)
    {
        if (p.C.Level >= Data.MaxLevel) return;
        if (p.C.Reborn > 0) xp = (int)Math.Round(xp * Data.RebornXp); if (MasterNear(p) is not null) xp = (int)Math.Round(xp * Data.BondXp); var was = p.C.Level; p.C.Xp += xp; p.Say("xp", xp); var up = false;
        while (p.C.Level < Data.MaxLevel && p.C.Xp >= Data.XpNeed(p.C.Level)) { p.C.Xp -= Data.XpNeed(p.C.Level); p.C.Level++; up = true; }
        if (p.C.Level >= Data.MaxLevel) p.C.Xp = 0;
        if (!up) return;
        p.Hp = p.C.MaxHp; p.Mp = 100; p.Ver++; Near(p.X, p.Z, p.Inst, o => o.Say("lvl", p.Id, p.C.Level)); Taught(p, was); RankUp(p); Checkpoint?.Invoke(p);
    }
    public bool GiveItem(Player p, string id, List<string>? enc = null)
    {
        if (p.C.Bag.Count >= Data.BagSize) { p.Say("full"); return false; }
        p.C.Bag.Add(new BagItem { Uid = Guid.NewGuid().ToString("N")[..12], Id = id, Enc = enc }); if (!p.C.Ward.Contains(id)) p.C.Ward.Add(id); p.Dirty = true; p.Say("loot", id); Checkpoint?.Invoke(p); return true;
    }
    private void Heal(Player p, double n, bool show = true) { if (MatchOf(p) is not null) n *= .5; if (p.Dead || n <= 0) return; var a = p.Hp; p.Hp = Math.Min(p.C.MaxHp, p.Hp + n); if (p.Fight is { } f && Now - f.Last <= FightGap) f.Healed += p.Hp - a; if (show && p.Hp - a >= 1) p.Say("heal", Math.Round(p.Hp - a)); }

    private void Potion(Player p, string kind)
    { if (MatchOf(p) is not null) { p.Say("msg", "Na arena não vale poção."); return; }
        if (p.Dead || Now < p.PotT) return; if (Rule(p.Inst, "jejum")) { p.Say("msg", "Regra da semana: poções não funcionam aqui."); return; }
        if (kind == "hp" && p.C.HpPots > 0 && p.Hp < p.C.MaxHp) { p.C.HpPots--; Heal(p, 30 + p.C.MaxHp * .40); }
        else if (kind == "mp" && p.C.MpPots > 0 && p.Mp < 99) { p.C.MpPots--; p.Mp = Math.Min(100, p.Mp + 60); }
        else return;
        p.PotT = Now + 5; p.Dirty = true; SendMe(p);
    }
    private void Equip(Player p, string uid)
    {
        if (p.Dead || p.Trade is not null || uid is null) return; if (MatchOf(p) is not null) { p.Say("msg", "Não dá para trocar de equipamento no meio da partida."); return; }
        if (Fighting(p)) { p.Say("msg", "Não dá para trocar de equipamento no meio da luta."); return; } // v172: tirar a roupa antes de cair livrava do desgaste da queda
        if (p.C.Eq.FirstOrDefault(e => e.Value.Uid == uid) is { Key: not null } worn) // já vestido: tira
        { if (p.C.Bag.Count >= Data.BagSize) { p.Say("full"); return; } p.C.Eq.Remove(worn.Key); p.C.Bag.Add(worn.Value); }
        else
        {
            var b = p.C.Bag.FirstOrDefault(i => i.Uid == uid); if (b is null) return; var it = Data.Items[b.Id];
            if (p.C.Level < it.Lv) { p.Say("msg", $"Precisa do nível {it.Lv}."); return; }
            p.C.Bag.Remove(b); if (p.C.Eq.Remove(it.Slot.ToString(), out var old)) p.C.Bag.Add(old); p.C.Eq[it.Slot.ToString()] = b; Remember(p.C); // troca: nada é criado nem copiado
        }
        p.Hp = Math.Min(p.Hp, p.C.MaxHp); p.Ver++; p.Dirty = true; SendMe(p);
    }
    private static bool NearShop(Player p) => p.Inst == 0 && Dist(p.X, p.Z, 0, 0) < 26;
    private void Buy(Player p, string id)
    {
        if (p.Dead || p.Trade is not null) return; if (!NearShop(p)) { p.Say("msg", "Volte à praça de Valdória para negociar."); return; }
        if (id is "hp" or "mp")
        {
            var price = PotionPrice(id == "hp", p); var n = id == "hp" ? p.C.HpPots : p.C.MpPots;
            if (n >= Data.MaxPotions || p.C.Gold < price) { p.Say("msg", n >= Data.MaxPotions ? "Você já carrega o máximo." : "Ouro insuficiente."); return; }
            p.C.Gold -= price; if (id == "hp") p.C.HpPots++; else p.C.MpPots++;
        }
        else
        {
            if (id is null || !Data.Items.TryGetValue(id, out var it) || it.Rar > 2) return; // rúnicas, aço e relíquias só caem de monstro
            if (p.C.Gold < it.Price * 2) { p.Say("msg", "Ouro insuficiente."); return; }
            if (p.C.Bag.Count >= Data.BagSize) { p.Say("full"); return; }
            p.C.Gold -= it.Price * 2; GiveItem(p, id);
        }
        p.Dirty = true; SendMe(p); Checkpoint?.Invoke(p);
    }
    private void Sell(Player p, string uid)
    {
        if (p.Dead || p.Trade is not null) return; if (!NearShop(p)) { p.Say("msg", "Volte à praça de Valdória para negociar."); return; }
        var b = p.C.Bag.FirstOrDefault(i => i.Uid == uid); if (b is null || Held(p, b)) return; // o item sai ANTES do ouro entrar; vender duas vezes não acha nada
        KeepGem(p, b); p.C.Bag.Remove(b); var pay = Data.SellPrice(b); p.C.Gold += pay; Regret(p, b, pay); p.Dirty = true; SendMe(p); Checkpoint?.Invoke(p);
    }
    // O caderno de missões abre em qualquer lugar do mundo, então aceitar e receber também valem em qualquer lugar.
    // Antes a praça era exigida e o aviso ficava escondido atrás da janela: parecia que o botão não funcionava.
    private static bool FarFromVarek(Player p) { if (p.Inst == 0) return false; p.Say("msg", "Saia da masmorra para falar com o Capitão Varek."); return true; }
    private void Talk(Player p) // Capitão Varek
    {
        if (p.Dead || p.C.Quest >= Data.Quests.Length) return; if (FarFromVarek(p)) return;
        var q = Data.Quests[p.C.Quest];
        if (p.C.QuestN < 0) { if (p.C.Level < q.MinLv) { p.Say("msg", $"Esta parte da história começa no nível {q.MinLv}."); return; } p.C.QuestN = 0; p.Say("quest", "start", q.Id); }
        else if (p.C.QuestN >= q.Count)
        {
            var fardo = Data.QuestBundle(q.Item); /* v169: missão que dava peça de topo dá um fardo do material dela */ if (q.Item is not null && fardo is null && p.C.Bag.Count >= Data.BagSize) { p.Say("full"); return; }
            p.C.Quest++; p.C.QuestN = -1; p.C.Gold += q.Gold; p.Say("quest", "done", q.Id); p.Say("gold", q.Gold, 0); GiveXp(p, q.Xp); if (fardo is { } fd) { AddMat(p, fd.Mat, fd.N); p.Say("gather", "done", fd.Mat, fd.N); } else if (q.Item is not null) GiveItem(p, q.Item); Checkpoint?.Invoke(p);
        }
        p.Dirty = true; SendMe(p);
    }
    private void Chat(Player p, string text)
    {
        if (Now < p.ChatT) return; text = Clean(text); if (text.Length == 0) return; p.ChatT = Now + .8;
        if (text.StartsWith("/t ")) { Tell(p, text[3..]); return; }
        var ch = text.StartsWith("/g ") ? "g" : text.StartsWith("/c ") ? "c" : ""; if (ch != "") text = text[3..].Trim(); if (text.Length == 0 || Silenced(p)) return; text = Words.Mask(text); var clan = ch == "c" ? ClanOf(p.Account) : null;
        if (ch == "g" && p.Party is null) { p.Say("msg", "Você não está em um grupo."); return; } if (ch == "c" && clan is null) { p.Say("msg", "Você não está em um clã."); return; }
        if (!Spoke(p, text)) return;
        foreach (var o in Players.Values) if (!Muted(o.Account, p.Account)) if (ch == "" || ch == "g" && o.Party == p.Party || clan is not null && clan.Members.ContainsKey(o.Account)) o.Say("chat", p.Id, p.Name, text, ch);
    }
    public static string Clean(string? t) { var s = new string((t ?? "").Where(ch => !char.IsControl(ch) && ch is not ('<' or '>')).ToArray()).Trim(); return s.Length > 120 ? s[..120] : s; }

    // ---------- um passo do mundo ----------
    public void Tick(double dt)
    {
        Now += dt; GhostOps();
        foreach (var p in Players.Values)
        {
            DurSync(p); if (p.Echo is not null) { TickEcho(p, dt); continue; } TickRisk(p, dt);
            if (p.AwayAt >= 0) { HoldStill(p); if (MatchOf(p) is null && !RiskBare(p)) p.InvulnT = Math.Max(p.InvulnT, 1); } Track(p, dt); if (p.StunT > 0) { p.StunT -= dt; continue; } p.Budget = Math.Min(p.Mounted ? 60 : MoveCap, p.Budget + (p.Mounted ? MountRate * (Data.MountOf(p.C)?.Speed ?? 1.7) : MoveRate) * (p.SlowT > 0 ? .65 : 1) * dt); p.Stam = Math.Min(100, p.Stam + 14 * (p.C.Has("swift") ? 1.4 : 1) * (1 + Tal(p, "folego")) * ImpRes(p) * dt); p.InvulnT -= dt; p.SlowT -= dt; p.HurtT += dt; if (p.Moving > 0) p.Moving--;
            TickTraining(p); TickCamp(p, dt); TickImp(p); if (p.Dead) continue; TickLift(p, dt); TickBond(p, dt); TickSign(p, dt); TickArmy(p, dt); TickRec(p); Scout(p); if (p.LanceUntil >= Now) TickLance(p);
            p.Mp = Math.Min(100, p.Mp + (p.Safe ? 20 : 9) * p.C.Def.Regen * (1 + BlessV(p, "folego") + Gem(p, "safira")) * ImpRes(p) * dt);
            if (p.Hp < p.C.MaxHp && (p.Safe || p.HurtT > 8) && !RiskBare(p) && !Rule(p.Inst, "jejum") && !Rule(p.Inst, "sangria")) p.Hp = Math.Min(p.C.MaxHp, p.Hp + p.C.MaxHp * (p.Safe ? .12 : .03) * dt);
        }
        searches = 0; TickSky(dt); TickShots(dt); TickHunt(dt); TickRift(dt); TickDeeds(dt); TickSeeks(dt); TickSecrets(dt); TickTales(dt); TickRides(dt); TickEvents(dt); TickCraft(dt); TickArena(dt); TickValeQueue(); TickNight(dt); TickGrudges(dt); TickPets(); TickSoar(); TickProps(); TickCaravan(dt); TickAuctions(dt);
        foreach (var m in Mobs.ToArray()) if (m.Alive) { Afflict(m); if (m.S.Id == Data.Dummy) TickDummy(m, dt); else if (m.Alive && m.Body is null) Think(m, dt); } else if (!m.Temp && (m.RespawnT -= dt) <= 0) { Place(m); if (m.Boss) foreach (var o in Players.Values) o.Say("sys", $"{m.Camp.BossName} voltou ao reino."); }
    }

    private void Think(Mob m, double dt)
    {
        var watched = false; Player? near = null; var nd = double.MaxValue;
        foreach (var p in Players.Values) { if (p.Inst != m.Inst) continue; var d = Dist(p.X, p.Z, m.X, m.Z); if (d < Data.View + 20) watched = true; if (!p.Dead && !p.Safe && p.InvulnT <= 0 && d < nd) { nd = d; near = p; } }
        if (!watched && !(m.Temp && m.Inst == 0)) { if (m.State != 0 || m.Hp < m.Full) { Retreat(m); m.State = 0; m.Hp = Math.Max(m.Hp, m.Full); m.Threat.Clear(); m.X = m.HomeX; m.Z = m.HomeZ; m.WindT = 0; m.Slam = null; ResetTactics(m); } return; } // ninguém olhando: descansa de graça
        m.AtkCd -= dt; m.SlowT -= dt; KinClock(m, dt); m.LeapCd -= Has(m, "veloz") ? dt * 2 : dt; if (m.StunT > 0) { m.StunT -= dt; m.WindT = 0; m.ShotT = 0; if (m.CastT > 0) Silence(m, Credit(m)); KinDrop(m, Credit(m)); if (m.Leap is { } cut && cut.T < cut.D.Wind) m.Leap = null; m.Slam = null; if (m.State == 3) m.State = 2; return; }
        if (m.Leap is { } lp) { StepLeap(m, lp, dt); return; } if (m.Camp.Id == "ladrao") { Flee(m, dt); return; } if (m.Camp.Id == "alma") { SoulWalk(m, dt); return; }
        var sp = m.S.Speed * (m.Job is null ? 1 : Tactics.Jobs[m.Job].Speed) * (m.SlowT > 0 ? .5 : 1) * (m.Phase >= 3 ? 1.35 : 1) * KinSpeed(m);
        if (m.State == 4) { DropMech(m); KinDrop(m, null); m.CastT = m.ShotT = 0; m.Hp = Math.Max(m.Hp, Math.Min(m.Full, m.Hp + m.MaxHp * .25 * dt)); if (Step(m, m.HomeX, m.HomeZ, sp * 1.6, dt) < 1) { m.State = 0; m.Threat.Clear(); m.Hp = Math.Max(m.Hp, m.Full); } return; }
        // alvo: quem mais incomodou; senão, quem passou perto demais (só os agressivos)
        Player? t = null; double best = 0;
        foreach (var (pid, thr) in m.Threat) if (Players.TryGetValue(pid, out var p) && !p.Dead && !p.Safe && p.Inst == m.Inst && thr > best) { best = thr; t = p; }
        if (m.TauntT > Now && Players.TryGetValue(m.TauntBy, out var tank) && !tank.Dead && !tank.Safe && tank.Inst == m.Inst) t = tank;
        if (t is null && !m.S.Passive && near is not null && nd < m.S.AggroR * Data.SkySight(SkyOver(m.X, m.Z, m.Inst))) { t = near; m.Threat.TryAdd(near.Id, .5); }
        if (t is null) { if (m.March > 0) { if (m.Camp.Id == "emboscada") Raidcart(m, sp, dt); else March(m, sp, dt); return; } if (m.State is 2 or 3) { Retreat(m); KinDrop(m, null); m.State = 4; m.WindT = 0; m.Slam = null; } else Wander(m, dt); return; }
        if (Dist(m.X, m.Z, m.HomeX, m.HomeZ) > m.S.LeashR * (m.Temp ? 2 : 1) || m.LostT > 4 || m.X * m.X + m.Z * m.Z < (Data.SafeR - 1) * (Data.SafeR - 1)) { Retreat(m); KinDrop(m, null); m.LostT = 0; m.State = 4; m.WindT = 0; m.Slam = null; m.Threat.Clear(); return; }
        var dist = Dist(t.X, t.Z, m.X, m.Z); m.TargetId = t.Id;
        if (Mechanic(m, dist, dt)) return;
        if (m.WindT > 0)
        {
            m.WindT -= dt; if (m.WindT > 0) return;
if (m.Slam is { } cs) { foreach (var p in Players.Values.ToArray()) if (p.Inst == m.Inst && cs.Any(c => Dist(p.X, p.Z, c.X, c.Z) < 9)) Hurt(p, m, m.Dmg * 1.9, "golpe pesado"); m.Slam = null; m.AtkCd = 1.6 / (m.Phase >= 3 ? 1.4 : 1); }
            else if (m.Heavy && Now < m.HeavyAt + .3) HeavyLand(m); // golpe pesado do bruto (Zone.Families.cs)
            else { m.Heavy = false; if (dist < m.Reach + 1.3 && (m.Inst != 0 || Walls.Clear(m.X, m.Z, t.X, t.Z))) Hurt(t, m, m.Dmg, ""); /* recuou a tempo: escapou */ AfterSwing(m); }
            m.State = 2; return;
        }
        if (m.Boss && (m.SpecialT -= dt) <= 0 && dist < 26)
        {
            m.SpecialT = m.Phase >= 3 ? 6 : 9; m.WindT = 1.5; m.State = 3; m.Slam = [(t.X, t.Z)];
            if (m.Phase >= 2) foreach (var o in Players.Values) if (o != t && !o.Dead && o.Inst == m.Inst && Dist(o.X, o.Z, m.X, m.Z) < 34 && m.Slam.Count < 4) m.Slam.Add((o.X, o.Z)); // da segunda fase em diante, mira em todos
            foreach (var c in m.Slam) Near(m.X, m.Z, m.Inst, o => o.Say("tele", Math.Round(c.X, 1), Math.Round(c.Z, 1), 9, 1.5)); return;
        }
        if (Family(m, t, dist, dt)) return;
        if (Support(m, t, dist, sp, dt)) return;
        m.Yaw = Math.Atan2(t.X - m.X, t.Z - m.Z);
        if (dist <= m.Reach && (m.Inst != 0 || Walls.Clear(m.X, m.Z, t.X, t.Z))) { if (m.AtkCd <= 0) { m.State = 3; m.WindT = .6; m.AtkCd = 1.5 * KinPace(m); } else m.State = 2; return; }
        if (TryLeap(m, t, dist)) return;
        var run = Math.Sqrt(t.Vx * t.Vx + t.Vz * t.Vz); m.State = 2;
        if (run >= 3 && dist > m.Reach + 1.6) { var (cx, cz) = Tactics.Chase(m.Id, t.X, t.Z, t.Vx, t.Vz); if (m.Inst == 0 && !Walls.Clear(m.X, m.Z, cx, cz)) (cx, cz) = (t.X, t.Z); Step(m, cx, cz, sp * Tactics.ChaseMul(dist, run), dt); return; } // corta o caminho de quem foge
        var ang = m.Id * 2.4; var k = Math.Min(1, dist / 6); // cada um chega por um lado: a matilha cerca em vez de empilhar
        Step(m, t.X + Math.Cos(ang) * (m.Reach - .5) * k, t.Z + Math.Sin(ang) * (m.Reach - .5) * k, sp, dt);
    }
    private static string NameOf(Mob m) => m.Body?.Name ?? m.Title ?? m.Camp.BossName ?? (m.Job is null ? m.S.Name : $"{m.S.Name} {Tactics.Jobs[m.Job].Name}");
    // com assinatura, quem cortou o canto é premiado e a próxima cura demora o tempo inteiro
    private void Silence(Mob m, Player? by = null) { var kin = m.Kin is not null && !KinOff && by is not null; m.CastT = 0; m.CastOn = null; m.JobT = Tactics.HealCd * (kin ? 1 : .6); Near(m.X, m.Z, m.Inst, o => o.Say("mcut", m.Id)); if (kin) { Kin(m, "cortou", by!.Id, 0); CutPrize(by); OpenGap(by, m); } }
    private void Wander(Mob m, double dt)
    {
        if ((m.Think -= dt) <= 0) { m.Think = 3 + rng.NextDouble() * 5; var a = rng.NextDouble() * Math.Tau; var r = m.Boss ? 5 : 9 * rng.NextDouble(); m.GoalX = m.HomeX + Math.Cos(a) * r; m.GoalZ = m.HomeZ + Math.Sin(a) * r; }
        m.State = Dist(m.X, m.Z, m.GoalX, m.GoalZ) < .6 ? 0 : 1; if (m.State == 1) Step(m, m.GoalX, m.GoalZ, m.S.Speed * .32, dt);
        if (m.Hp < m.Full) m.Hp = Math.Min(m.Full, m.Hp + m.MaxHp * .05 * dt);
    }
    // na masmorra, cair não zera a luta: o inimigo só recupera metade do que perdeu
    private static void Retreat(Mob m) { if (m.Inst != 0 && m.Body is null && m.Hp > 0) m.Cap = m.Hp + (m.MaxHp - m.Hp) * .5; }
    // anda até o ponto contornando paredes; devolve quanto falta em linha reta
    private int searches; // buscas de caminho neste passo: teto fixo, para uma multidão não travar o laço
    private double Step(Mob m, double x, double z, double speed, double dt)
    {
        var d = Dist(m.X, m.Z, x, z); if (d < .05) return d; double tx = x, tz = z;
        if (m.Inst == 0 && !Walls.Clear(m.X, m.Z, x, z))
        {
            m.WayT -= dt; var moved = Dist(m.WayX, m.WayZ, x, z) > 3;
            if ((m.Way is null || m.Way.Count == 0 || moved) && m.WayT <= 0 && searches < 4) { searches++; m.WayX = x; m.WayZ = z; m.Way = Walls.Path(m.X, m.Z, x, z); m.WayT = m.Way is null ? 1.5 : .7; }
            if (m.Way is { Count: > 0 } w)
            {
                m.LostT = 0; if (w.Count > 1 && Walls.Clear(m.X, m.Z, w[1].X, w[1].Z)) w.RemoveAt(0);
                (tx, tz) = w[0]; if (Dist(m.X, m.Z, tx, tz) < .6) { w.RemoveAt(0); return d; }
            }
            else if (m.State != 4) { m.LostT += dt; return d; } // sem caminho: espera, e Think desiste depois de alguns segundos. Voltando para casa, atravessa
        }
        else { m.Way = null; m.LostT = 0; }
        var k = Dist(m.X, m.Z, tx, tz); if (k < .01) return d; var s = Math.Min(k, speed * dt); m.X += (tx - m.X) / k * s; m.Z += (tz - m.Z) / k * s; m.Yaw = Math.Atan2(tx - m.X, tz - m.Z);
        if (m.Inst != 0) foreach (var (cx, cz) in Data.CryptColumns) { var q = Dist(m.X, m.Z, cx, cz); if (q < 2.1 && q > .01) { m.X = cx + (m.X - cx) / q * 2.1; m.Z = cz + (m.Z - cz) / q * 2.1; } }
        Pen(m);
        return Dist(m.X, m.Z, x, z);
    }
    // dentro da masmorra ninguém atravessa a grade fechada nem a parede: monstro que recuava andando saía da sala, e a grade nunca mais abria
    private void Pen(Mob m) { if (m.Inst == 0 || !runs.TryGetValue(m.Inst, out var r)) return; m.X = Math.Clamp(m.X, Data.CryptX - 41, Data.CryptX + 13); m.Z = Math.Clamp(m.Z, Data.CryptZ - 10, Math.Min(Data.CryptZ + 110, r.GateZ - 1)); }
    private void Hurt(Player p, Mob m, double raw, string how)
    {
        if (p.Dead || p.Safe) return; if (p.InvulnT > 0) { Slipped(p, m); return; } if (Parried(p, m, how)) return;
        var stance = Data.ArmOf(p.C).Taken;
        raw *= Dealt(m) * PackMul(m, p) * (Rule(p.Inst, "vidro") ? 1.6 : 1) * Elx(p, "elx_pedra", .88); p.FoughtT = Now; var heavy = how == Data.BruteHow; // o golpe pesado do bruto não se aguenta na Muralha nem no Escudo
        if (!heavy && Active(p, "wall") && MasterOf(p, "shield_wall") is not null) Strike(p, m, p.C.Atk * .8, 0, "shield_wall"); // Represália
        if (!heavy && Active(p, "ward") && MasterOf(p, "shield") is not null) Strike(p, m, p.C.Atk * .7, 0, "shield"); // Rebote
        var dmg = Math.Max(1, Math.Round(raw * p.C.TakenMul * Toughness(p) * (1 - MstNum(p, "taken")) * stance * (heavy ? 1 : Active(p, "wall") ? .4 : Active(p, "ward") ? .5 : 1) * Boon(p, "vigilia", -.015) * (1 - Math.Min(.4, BlessV(p, "casca"))) * (.9 + rng.NextDouble() * .2)));
        dmg = Cover(p, m, dmg); if (p.Mounted) Unhorse(p, dmg); if (p.C.Has("thorns")) Strike(p, m, dmg * .3 + 2, 0, "espinhos");
        if (Has(m, "vampira") && m.Alive) { var h = Math.Min(m.MaxHp * .03, dmg * 5); m.Hp = Math.Min(m.MaxHp, m.Hp + h); Near(m.X, m.Z, m.Inst, o => o.Say("mheal", m.Id, m.Id, Math.Round(h))); }
        Wound(p, dmg, m, how);
    }
    private void Wound(Player p, double dmg, Mob m, string how)
    {
        dmg = Math.Max(1, Math.Round(dmg)); p.Hp -= dmg; p.HurtT = 0; ImpHit(p, dmg); Venge(p, dmg); if (p.C.Cls == "warrior") p.Mp = Math.Min(100, p.Mp + 8); p.Say("hurt", dmg, m.Id); Suffered(p, NameOf(m), how, dmg); Tally(p, 0, dmg);
        if (p.Hp > 0 || Stubborn(p)) return;
        Deaths++; p.Hp = 0; p.Dead = true; p.LiftT = 0; p.Lifting = 0; p.BondV = 0; p.StunT = 0; p.Venge = 0; p.Elems.Clear(); /* caiu: a Vingança e as brasas do Mago zeram junto com os efeitos (antes o valor ficava guardado sem o aviso na tela) */ p.Windows.Clear(); CalmBuffs(p); foreach (var o in Mobs) o.Threat.Remove(p.Id);
        WearDeath(p); RiskFell(p); /* v170: antes do aviso de queda, para a tela de "Você caiu" já saber do espólio */ Report(p, "dead", NameOf(m)); p.Say("dead", NameOf(m)); Grow(m, p); Near(p.X, p.Z, p.Inst, o => { if (o != p) o.Say("fall", p.Id); });
    }
    private void Near(double x, double z, int inst, Action<Player> f) { foreach (var o in Players.Values) if (o.Inst == inst && Dist(o.X, o.Z, x, z) < Data.View) f(o); }

    // ---------- o que cada um enxerga ----------
    public void SendMe(Player p) => p.MeChanged = true;
    public object Me(Player p)
    {
        var c = p.C; var q = c.Quest < Data.Quests.Length ? Data.Quests[c.Quest] : null;
        return new { id = p.Id, name = p.Name, cls = c.Cls, stance = Data.ArmId(c), lv = c.Level, xp = c.Xp, need = Data.XpNeed(c.Level), rest = c.Rest, gold = c.Gold, hpMax = c.MaxHp, atk = Math.Round(c.Atk), def = Math.Round(c.Armor), pots = new[] { c.HpPots, c.MpPots },
            reg = RegionRows(c), jobs = c.Jobs, elix = c.Elix, brew = Data.Elixirs.Where(e => Active(p, e.Id)).ToDictionary(e => e.Id, e => Math.Round(p.Buffs[e.Id] - Now)), kits = c.Kits.Select(k => new { name = k.Name, eq = k.Eq, tal = k.Tal.Values.Sum(), spec = k.Spec }), gems = c.Gems, ward = c.Ward, look = c.Look, bag = c.Bag.Select(b => new object[] { b.Uid, b.Id, b.Plus, b.Enc ?? [], b.Gem ?? "", b.By ?? "", b.Lock ? 1 : 0 }), sold = p.Sold.Select(s => new object[] { s.B.Uid, s.B.Id, s.B.Plus, s.B.Enc ?? [], s.Pay }), eq = c.Eq.ToDictionary(e => e.Key, e => new object[] { e.Value.Uid, e.Value.Id, e.Value.Plus, e.Value.Enc ?? [], e.Value.Gem ?? "", e.Value.By ?? "" }), combos = c.Combos, reacts = c.Reacts, beast = c.Beast, hunts = c.Hunts, seek = SeekOf(p), fac = new { id = c.Fac, rep = c.Rep, mob = c.FacMob, n = c.FacN, need = Data.FacNeedOf(c.FacMob), left = Data.FacTasks - (c.FacDay == Day ? c.FacDone : 0) }, trial = TrialRow(c), tale = TaleRow(c), affix = HeroAffix, chest = c.RaidWeek == WeekOf(Day) ? 0 : 1, week1 = c.WeekDone == WeekOf(Day) ? 0 : 1, heroDone = c.HeroDay == Day ? c.HeroDone : [], secrets = c.Secrets, title = c.Title, titles = Data.Titles.Where(t => t.Has(c)).Select(t => t.Id), uses = c.Uses, path = c.Pristine ? Data.Paths.Keys.Where(k => Data.Skills[k].Cls == c.Cls).ToDictionary(k => k, k => PathKey(c, k)!) : c.Path, /* v171: em partida a tela mostra o caminho que VALE lá (o escolhido, ou o de partida) */ pvp = c.Pristine ? Data.PvpLv : 0, mats = c.Mats, risk = RiskRow(p), dur = DurRows(c), fix = RepairBill(c), prof = c.Prof, mount = p.Mounted, ride = Data.MountOf(c)?.Id ?? "", rides = c.Rides, mounts = Data.Mounts.Where(m => Data.Owns(c, m)).Select(m => m.Id), tal = c.Tal, mst = new { xp = c.Mst, pick = c.MstPick }, talPts = Data.TalentPoints(c), spec = c.Spec, pet = c.Pet, reborn = c.Reborn, house = HouseRow(p), valeQ = valeQ.Any(q => q.T.Contains(p)), bond = BondOf(p)?.MasterName, puz = Data.Puzzles.Where(q => c.Deeds.GetValueOrDefault("puz_" + q.Id) > 0).Select(q => q.Id), ach = c.Ach, achn = Data.Achs.Select(a => Math.Min(a.Goal, a.Count(c))), abyss = c.Abyss, bless = p.Bless, offer = p.Offer, inst = p.Inst, place = PlaceOf(p), elo = c.Elo, arena = new[] { c.ArenaW, c.ArenaL }, queued = queue.Any(q => q.Contains(p)), bosses = c.Bosses, clan = ClanOf(p.Account)?.Tag, bounty = new { mob = c.BountyMob, n = c.BountyN, count = c.BountyCount, left = Data.BountiesPerDay - (c.BountyDay == Day ? c.BountyDone : 0) }, quest = q is null ? null : new { id = q.Id, mob = q.Mob, n = c.QuestN, count = q.Count }, questsDone = c.Quest };
    }
    public object View(Player p)
    {
        List<object[]> ps = [], ms = [], who = [], mobs = []; var seenP = new HashSet<int>(); 
        foreach (var o in Players.Values)
        {
            if (o == p || o.Inst != p.Inst || Dist(o.X, o.Z, p.X, p.Z) > Data.View) continue;
            seenP.Add(o.Id); if (p.KnownP.GetValueOrDefault(o.Id) != o.Ver) { p.KnownP[o.Id] = o.Ver; who.Add([o.Id, o.Name, o.C.Cls, o.C.Level, Data.ArmId(o.C), Looks(o.C).ToArray(), o.Brain is not null ? "MERC" : ClanOf(o.Account)?.Tag ?? "", o.Mounted ? Data.MountOf(o.C)?.Id ?? "warhorse" : "", TitleOf(o.C), o.C.Spec, o.C.Pet, o.C.Reborn]); }
            { var st = o.Dead ? 2 : o.Moving > 0 ? 1 : 0; var mk = Lit(o); ps.Add(mk is null ? [o.Id, Math.Round(o.X, 2), Math.Round(o.Z, 2), Math.Round(o.Yaw, 2), Math.Round(o.Hp / o.C.MaxHp, 2), st] : [o.Id, Math.Round(o.X, 2), Math.Round(o.Z, 2), Math.Round(o.Yaw, 2), Math.Round(o.Hp / o.C.MaxHp, 2), st, mk]); }
        }
        foreach (var k in p.KnownP.Keys.Where(k => !seenP.Contains(k)).ToArray()) p.KnownP.Remove(k);
        foreach (var m in Mobs)
        {
            if (!m.Alive || m.Body is { } bp && (bp == p || MatchOf(p)?.Teams.Any(x => x.Contains(p) && x.Contains(bp)) == true) || m.Inst != p.Inst || Dist(m.X, m.Z, p.X, p.Z) > Data.View) { p.KnownM.Remove(m.Id); continue; }
            if (p.KnownM.Add(m.Id)) mobs.Add([m.Id, m.S.Id, NameOf(m), m.Lv, m.Scale, m.S.Passive ? 1 : 0, m.Body?.Id ?? 0, m.Camp.Id == "presa" ? "presa" : m.Rank > 0 ? "rancor" : m.Camp.Id == "ladrao" ? "ladrao" : m.Broken ? "" : m.Job ?? m.Kin ?? ""]); // sem função no bando, vai a família (bruto, matilha): o jogo põe o ícone ao lado do nome
            ms.Add([m.Id, Math.Round(m.X, 2), Math.Round(m.Z, 2), Math.Round(m.Yaw, 2), Math.Round(m.Hp / m.MaxHp, 3), m.State, FxBits(m)]);
        }
        var ev = p.Ev.ToArray(); p.Ev.Clear(); var me = p.MeChanged ? Me(p) : null; p.MeChanged = false;
        return new { t = Math.Round(Now, 2), hp = Math.Round(p.Hp), mp = Math.Round(p.Mp), dead = p.Dead, st = Math.Round(p.Stam), on = Players.Values.Count(o => o.Brain is null), pt = PartyRows(p), ef = EffectRows(p), mt = MeterRow(p), run = RunRow(p), arena = ArenaRow(p), vale = ValeRow(p), inv = InvasionRow(), titan = TitanRow(), gr = GrudgeRows(p), hunt = HuntRow(), rift = RiftRow(), city = City("refugiados") + "," + City("coracao"), nd = NodesDown(), pd = PropsDown(p), cart = CartRow(), sky = SkyOver(p.X, p.Z, p.Inst), p = ps, m = ms, who, mobs, ev, me };
    }
    public static object Catalog() => new { album = Data.AlbumAt, mst = Data.MstCatalog(), threat = new { gray = Data.ThreatGray, green = Data.ThreatGreen, orange = Data.ThreatOrange, red = Data.ThreatRed, mul = Enumerable.Range(Data.ThreatGray, Data.ThreatRed - Data.ThreatGray + 1).Select(Data.ThreatReward) }, cc = new { window = Data.CcWindow, full = Data.CcFull, half = Data.CcHalf }, regions = Data.Regions.Select(r => new { r.Id, r.Name, r.Icon, r.Gold, r.Gem, lv = Data.RegionLv[r.Id], title = r.TitleName, goals = Data.RegionGoals[r.Id].Select(g => new[] { g.Id, g.Text }) }), places = Data.Places.Select(l => new object[] { l.Id, l.X, l.Z }),  holds = Data.Holds, holdAt = Data.HoldAt, kitMax = Data.KitMax, props = Data.Props.Select(x => new object[] { x.X, x.Z, x.Kind == "pilar" ? 1 : 0, x.Deep ? 1 : 0 }), sets = Data.Sets.Select(x => new { x.Id, x.Icon, x.Name, x.Items, tiers = x.Tiers.Select(t => new object[] { t.N, t.Text }) }), mounts = Data.Mounts.Select(x => new { x.Id, x.Icon, x.Name, x.Lv, x.Price, x.Speed, x.Grip, x.Text, quest = Data.RideQuests.TryGetValue(x.Id, out var rq) ? new { rq.Intro, rq.X, rq.Z, rq.End, steps = rq.Steps.Select(s => new object[] { s.Text, s.Count, s.Goal }) } : null }), achs = Data.Achs.Select(a => new { a.Id, a.Icon, a.Group, a.Name, a.Text, a.Goal, a.Gold }), blessings = Data.Blessings.Select(x => new { x.Id, x.Icon, x.Name, x.Text }), abyssLv = Data.AbyssLv, nodes = Data.Nodes.Select(n => new object[] { n.X, n.Z, n.Kind }), mats = Data.Mats.ToDictionary(m => m.Key, m => new { name = m.Value.Name, icon = m.Value.Icon }), recipes = Data.Recipes.Select(r => new { r.Id, r.Name, r.Icon, r.Cost, r.Gold, r.Item, r.Job, r.Need, r.Pts, r.Top }), forja = Data.ForjaCatalog(), risk = Data.RiskCatalog(), jobs = Data.Jobs, jobAt = Data.JobAt, elixirs = Data.Elixirs.Select(e => new { e.Id, e.Name, e.Icon, e.Text }), aucH = Data.AuctionHours, items = Data.Items.Values.Select(i => new { i.Id, i.Name, i.Icon, slot = i.Slot.ToString(), i.Tier, i.Rar, i.Lv, i.Atk, i.Def, i.Hp, i.Price, i.Color, i.Plate, i.Trim, perk = i.PerkText }), quests = Data.Quests.Select(q => new { q.Id, q.Name, q.Text, q.Count, q.Xp, q.Gold, Item = Data.IsTop(q.Item) ? null : q.Item, mats = Data.QuestBundle(q.Item) is { } qb ? new object[] { qb.Mat, qb.N } : null, q.Chapter, q.MinLv, q.Mob }), chapters = Data.Chapters, choices = Data.Choices, camps = Data.Camps.Where(c => c.Mob != Data.Dummy).Select(c => new { c.Id, c.X, c.Z, c.R, c.Mob, c.Lv, boss = c.BossName }), potions = new[] { Data.HpPotionPrice, Data.MpPotionPrice }, bag = Data.BagSize, paths = Data.Paths, masters = Data.Masters, masterRank = Data.MasterRank, open = Data.OpenLv, reactions = Data.Reacts, gems = Gems.All.Values, gemCost = new { need = Gems.Need, buy = Gems.BuyPrice, join = Gems.JoinGold, pull = Gems.PullGold }, beastAt = Data.BeastAt, dummy = new[] { Data.DummyX, Data.DummyZ }, skills = Data.Skills.ToDictionary(k => k.Key, k => new { k.Value.Mult, k.Value.Cd, k.Value.Cost, k.Value.Ticks }), rankAt = Data.RankAt, forge = Data.ForgeOdds, swap = Data.PathSwapPrice, clanPrice = Data.ClanPrice, mountLv = Data.MountLv, cryptLv = Data.CryptLv, furnaceLv = Data.FurnaceLv, cathedralLv = Data.CathedralLv, rootLv = Data.RootLv, carcassLv = Data.CarcassLv, vale = new { lv = Data.ValeLv, goal = Data.ValeGoal, w = Data.ValeW, d = Data.ValeD, r = Data.FlameR }, homes = Data.HomeTiers, homeLv = Data.HomeLv, bond = new { master = Data.MasterLv, pupil = Data.PupilLv, grad = Data.GradLv, max = Data.PupilMax }, reborn = new { max = Data.RebornMax, bonus = Data.RebornBonus, xp = Data.RebornXp }, raidLv = Data.RaidLv, weeklyLv = Data.WeeklyLv, raidMin = Data.RaidMin, partyMax = Data.PartyMax, rules = Data.Rules, weekPrize = Data.WeekPrize, throneLv = Data.ThroneLv, swampLv = Data.SwampLv, skyLv = Data.SkyLv, dock = new[] { Data.DockX, Data.DockZ, Data.Isles[0].R }, bog = new[] { Data.BogX, Data.BogZ, Data.BogR }, supreme = Data.Supreme, maxLv = Data.MaxLevel, talents = Data.Talents, pets = Data.Pets, puzzles = Data.Puzzles.Select(q => new { q.Id, q.Name, q.Icon, q.X, q.Z, q.Kind, q.Lv, q.Pieces, q.Turns, reward = q.SigilText, signs = q.Kind == "lajes" ? Data.SlabSigns(q) : "" }), citySteps = Data.CitySteps, trophies = Data.Trophies, petLv = Data.PetLv, nightLv = Data.NightLv, specs = Data.Specs, specLv = Data.SpecLv, talReset = Data.TalentReset, specSwap = Data.SpecSwap, talFrom = Data.TalentFrom, heroUp = HeroUp, seasonMin = SeasonMin, pvp = new { lv = Data.PvpLv, days = Data.SeasonDays, epoch = Data.SeasonEpoch, min = Data.SeasonMin, balMin = Data.BalMin, repeat = Data.PvpRepeat, top = SeasonTop, div = Data.Divisions.Select(d => new object[] { d.From, d.Icon, d.Name, d.Id, d.Title }) }, crypt = new[] { Data.CryptX, Data.CryptZ }, cols = Data.CryptColumns.Select(c => new[] { c.X, c.Z }), gate = new[] { Data.GateX, Data.GateZ }, mobs = Data.Mobs.Select(m => new { m.Id, m.Name, m.Lv, kin = Data.KinsOf(m.Id) }), combos = Combos.Select(c => new { c.Id, c.Fx, c.Cls, c.Name, c.Text }), enchants = Enchants.All.Values.Select(e => new { e.Id, e.Name, e.Icon, e.V, e.Text }), leaves = Data.Leaves, post = new[] { Data.PostX, Data.PostZ, Data.PostR }, frostLv = Data.FrostLv, legends = Data.Legends.Values.Select(l => new { l.Perk, l.Cls, l.Skill, l.Echo, l.Cd, l.Fx }), secrets = Data.Secrets, finds = Data.Finds, factions = Data.Factions, facAt = Data.FacAt, facLv = Data.FacLv, facSwap = Data.FacSwap, facNeed = Data.FacNeed, facPrice = new[] { Data.FacPriceA, Data.FacPriceB }, titles = Data.Titles.Select(t => new { t.Id, t.Name, t.Text }) };
}
