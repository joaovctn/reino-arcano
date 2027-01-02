namespace ReinoArcano.Api.World;

// v168: MAESTRIA — o segundo eixo de força: ficar bom no que você USA. Uma trilha por TIPO DE ARMA (os 20 de WorldData.Arms.cs)
// e uma de ARMADURA. O jogo não tem divisão pesada/média/leve (as peças só têm lugar do corpo, degrau e conjunto), então a armadura
// é UMA trilha só, que vale com MstArmorMin peças vestidas. A chave é texto: no dia em que existir a divisão, são só chaves novas.
//
// GANHO: abate em que o herói LUTOU (a mesma fatia de dano que dá recompensa), medido pela régua de perigo da v167 (WorldData.Threat.cs):
//   cinza 0 · verde 3 · no nível 10 · laranja 13 · vermelho 16   (chefe ×10, presa ×5)   e vitória PAGA na arena ranqueada: 60.
// O ponto vai para o tipo com que o herói causou a MAIOR PARTE do dano naquele monstro (Mob.ArmBy): trocar de arma na hora do abate não rende.
// CURVA: para sair do nível n pede-se MstPer × n pontos (220 · n). Total para ESTAR no nível n: 110 · n · (n − 1).
//   nível 10 =   9 900 pontos (~990 abates no nível; ~1 h por dia a 150 abates/h = primeira semana)
//   nível 50 = 269 500 pontos (~27 000 abates; no mesmo ritmo, uns 6 meses). Sem limite diário: só a curva.
// O QUE DÁ: marcos pequenos a cada 5 níveis (MstMarks). Somados no 50: +7% de dano, +4% no golpe básico, +3% de crítico, −2% de recarga
//   = 12–15% de poder NAQUELE tipo (MstPower; teste em WorldV168Tests). Armadura: −1% de dano recebido a cada 10 níveis (−5% no 50).
// ESCOLHAS: nos níveis 15, 30 e 45 de cada arma, uma VARIAÇÃO de uma técnica que a classe já tem (MstVars): duas opções, as duas
//   com ganho e custo (MstMods), do mesmo jeito que os caminhos das técnicas. A primeira escolha é de graça; trocar custa MstSwap de ouro.
//   A variação só vale enquanto AQUELE tipo está na mão.
// PvP NIVELADO (parte 6): todo bônus NUMÉRICO passa por MstBonus(…, leveled) — em partida de arena e do Vale ele já nasce zerado
//   (Zone.MstLeveled). As VARIAÇÕES continuam valendo lá: são a "montagem" do jogador, e nenhuma é só vantagem.
public record MstMark(int At, string Key, double V, string Text);
/// <summary>Molde de variação: o que muda na técnica. NoStun = troca o atordoamento por Slow segundos de lentidão.</summary>
public record MstMod(string Id, string Name, string Text, double Mult = 1, double Cd = 1, double Cost = 1, int Targets = 0, double TargetsMul = 1, double Stun = 0, bool NoStun = false, double Slow = 0, double Leech = 0, double BuffT = 0, string? Fx = null);
public record MstVar(string Arm, int At, string Skill, string A, string B);

public static partial class Data
{
    public const int MstMax = 50, MstPer = 220, MstSwap = 1500, MstBoss = 10, MstPrey = 5, MstArenaWin = 60, MstArmorMin = 3, MstMigMax = 20;
    public const double MstMigPer = .2, MstBasicShare = .35, MstCritGain = .8; // migração: nível de maestria = 20% do nível do herói (até 20) · fatia do dano que vem do golpe básico · o crítico vale +80% (Zone.Damage)
    public const string MstArmor = "armor";
    public static readonly int[] MstKill = [0, 3, 10, 13, 16]; // pela cor do monstro: ThreatOf (0 cinza … 4 vermelho)
    public static readonly int[] MstChoiceAt = [15, 30, 45];
    public static readonly MstMark[] MstMarks =
    [
        new(5, "basic", .04, "+4% de dano no golpe básico"), new(10, "dmg", .02, "+2% de dano das técnicas e golpes"), new(20, "crit", .015, "+1,5% de chance de crítico"), new(25, "cd", .02, "Técnicas recarregam 2% mais rápido"),
        new(35, "dmg", .02, "+2% de dano das técnicas e golpes"), new(40, "crit", .015, "+1,5% de chance de crítico"), new(50, "dmg", .03, "+3% de dano das técnicas e golpes"),
    ];
    public static readonly MstMark[] MstArmorMarks = [new(10, "taken", .01, "−1% de dano recebido"), new(20, "taken", .01, "−1% de dano recebido"), new(30, "taken", .01, "−1% de dano recebido"), new(40, "taken", .01, "−1% de dano recebido"), new(50, "taken", .01, "−1% de dano recebido")];
    public static readonly Dictionary<string, MstMod> MstMods = new MstMod[]
    {
        new("peso", "Peso", "+20% de dano, mas a recarga fica 20% maior", 1.20, 1.20), new("cadencia", "Cadência", "Recarga 15% menor, mas −12% de dano", .88, .85),
        new("poupa", "Economia", "Custa 30% menos, mas −5% de dano", .95, Cost: .7), new("gana", "Gana", "Recarga 12% menor, mas custa 30% mais", Cd: .88, Cost: 1.3),
        new("lento", "Grilhão", "Em vez de atordoar, deixa lento por 3 s e causa +12% de dano", 1.12, NoStun: true, Slow: 3), new("trava", "Trava", "Atordoa 0,5 s a mais, mas −12% de dano", .88, Stun: .5),
        new("sanguessuga", "Sanguessuga", "Cura 6% do dano causado, mas −8% de dano", .92, Leech: .06), new("sangra", "Fio Aberto", "Deixa o alvo sangrando, mas −12% de dano", .88, Fx: "bleed"),
        new("leque", "Leque", "Acerta 3 alvos a mais, mas −8% de dano", .92, Targets: 3), new("foco", "Foco", "Acerta metade dos alvos, mas +15% de dano", 1.15, TargetsMul: .5),
        new("longo", "Fôlego", "Dura 1 s a mais, mas a recarga fica 25% maior", Cd: 1.25, BuffT: 1), new("curto", "Prontidão", "Recarga 15% menor, mas dura 1 s a menos", Cd: .85, BuffT: -1),
    }.ToDictionary(m => m.Id);
    // tipo de arma · nível · técnica (que a classe JÁ tem) · opção a · opção b. Golpe básico só recebe molde que não mexe em recarga nem em alvos: quem manda nisso é o tipo de arma (Armed).
    public static readonly MstVar[] MstVars =
    [
        new("sword_1h", 15, "heavy_cleave", "peso", "cadencia"), new("sword_1h", 30, "heroic_charge", "lento", "trava"), new("sword_1h", 45, "war_flame_blade", "gana", "poupa"),
        new("dual_sword", 15, "basic_sword", "sangra", "sanguessuga"), new("dual_sword", 30, "whirlwind", "cadencia", "peso"), new("dual_sword", 45, "heavy_cleave", "leque", "foco"),
        new("sword_shield", 15, "shield_wall", "longo", "curto"), new("sword_shield", 30, "heroic_charge", "trava", "poupa"), new("sword_shield", 45, "war_war_cry", "lento", "cadencia"),
        new("axe_2h", 15, "heavy_cleave", "peso", "sangra"), new("axe_2h", 30, "seismic_slam", "peso", "poupa"), new("axe_2h", 45, "whirlwind", "foco", "sanguessuga"),
        new("spear", 15, "heroic_charge", "cadencia", "lento"), new("spear", 30, "whirlwind", "foco", "cadencia"), new("spear", 45, "seismic_slam", "gana", "leque"),
        new("greatsword", 15, "whirlwind", "leque", "peso"), new("greatsword", 30, "heavy_cleave", "sanguessuga", "peso"), new("greatsword", 45, "seismic_slam", "cadencia", "foco"),
        new("hammer", 15, "seismic_slam", "peso", "gana"), new("hammer", 30, "war_war_cry", "trava", "lento"), new("hammer", 45, "heroic_charge", "peso", "trava"),
        new("katana", 15, "basic_sword", "sangra", "sanguessuga"), new("katana", 30, "war_flame_blade", "cadencia", "peso"), new("katana", 45, "whirlwind", "gana", "sangra"),
        new("bow", 15, "rapid_shot", "peso", "cadencia"), new("bow", 30, "piercing_arrow", "gana", "poupa"), new("bow", 45, "arrow_rain", "leque", "foco"),
        new("longbow", 15, "piercing_arrow", "peso", "foco"), new("longbow", 30, "eagle_eye", "longo", "curto"), new("longbow", 45, "arc_poison_arrow", "peso", "cadencia"),
        new("crossbow", 15, "basic_arrow", "sangra", "sanguessuga"), new("crossbow", 30, "piercing_arrow", "sangra", "peso"), new("crossbow", 45, "rapid_shot", "gana", "poupa"),
        new("knives", 15, "rapid_shot", "sangra", "sanguessuga"), new("knives", 30, "evasive_leap", "cadencia", "peso"), new("knives", 45, "arc_wind_step", "peso", "cadencia"),
        new("staff", 15, "meteor", "peso", "cadencia"), new("staff", 30, "quake", "lento", "trava"), new("staff", 45, "tornado", "leque", "foco"),
        new("wand", 15, "slash", "peso", "cadencia"), new("wand", 30, "wave", "gana", "poupa"), new("wand", 45, "tornado", "cadencia", "peso"),
        new("spellblade", 15, "slash", "sangra", "sanguessuga"), new("spellblade", 30, "wave", "foco", "leque"), new("spellblade", 45, "shield", "longo", "curto"),
        new("astral", 15, "roots", "lento", "trava"), new("astral", 30, "horizon", "gana", "poupa"), new("astral", 45, "meteor", "foco", "leque"),
        new("grimoire_orb", 15, "shadow_lance", "peso", "cadencia"), new("grimoire_orb", 30, "abyss_pit", "leque", "foco"), new("grimoire_orb", 45, "shadow_nova", "gana", "poupa"),
        new("scythe", 15, "soul_drain", "peso", "sanguessuga"), new("scythe", 30, "dk_abyss_chains", "lento", "trava"), new("scythe", 45, "shadow_nova", "foco", "sangra"),
        new("skullstaff", 15, "raise_dead", "peso", "cadencia"), new("skullstaff", 30, "dk_necro_pact", "gana", "poupa"), new("skullstaff", 45, "abyss_pit", "peso", "cadencia"),
        new("athame", 15, "basic_shadow", "sangra", "sanguessuga"), new("athame", 30, "shadow_lance", "sangra", "gana"), new("athame", 45, "soul_drain", "cadencia", "foco"),
    ];
    private static readonly Dictionary<string, MstVar[]> mstByArm = MstVars.GroupBy(v => v.Arm).ToDictionary(g => g.Key, g => g.OrderBy(v => v.At).ToArray());
    public static MstVar[] MstVarsOf(string arm) => mstByArm.GetValueOrDefault(arm) ?? [];
    public static MstVar? MstVarOf(string arm, int at) => MstVarsOf(arm).FirstOrDefault(v => v.At == at);

    /// <summary>Pontos acumulados para ESTAR no nível lv (1 = 0).</summary>
    public static int MstTotal(int lv) => MstPer * lv * (lv - 1) / 2;
    public static int MstLvOf(int pts) { var l = 1; while (l < MstMax && pts >= MstTotal(l + 1)) l++; return l; }
    public static int MstLv(Character c, string track) => MstLvOf(c.Mst.GetValueOrDefault(track));
    public static int ArmorWorn(Character c) => c.Eq.Keys.Count(k => k != nameof(Slot.Weapon));
    private static double MstSum(MstMark[] marks, int lv, string key) { double t = 0; foreach (var m in marks) if (m.Key == key && lv >= m.At) t += m.V; return t; }
    /// <summary>
    /// O ÚNICO lugar de onde sai bônus NUMÉRICO de maestria. key: "dmg", "basic", "crit", "cd" (do tipo de arma na mão) e "taken" (armadura).
    /// leveled = luta de poder nivelado (arena, Vale): devolve 0. As variações escolhidas NÃO passam por aqui (Zone.Tuned) e continuam valendo.
    /// </summary>
    public static double MstBonus(Character c, string key, bool leveled = false)
    {
        if (leveled) return 0;
        return key == "taken" ? (ArmorWorn(c) < MstArmorMin ? 0 : MstSum(MstArmorMarks, MstLv(c, MstArmor), key)) : MstSum(MstMarks, MstLv(c, ArmId(c)), key);
    }
    /// <summary>Quanto de PODER o bônus numérico de um tipo de arma vale no nível lv (1 = nada): dano × básico × crítico × recarga. crit0 = chance de crítico que o herói já tinha.</summary>
    public static double MstPower(int lv, double crit0 = .10) => (1 + MstSum(MstMarks, lv, "dmg")) * (1 + MstSum(MstMarks, lv, "basic") * MstBasicShare) * (1 + MstSum(MstMarks, lv, "crit") * MstCritGain / (1 + crit0 * MstCritGain)) / (1 - MstSum(MstMarks, lv, "cd"));
    public static double MstArmorPower(int lv) => 1 / (1 - MstSum(MstArmorMarks, lv, "taken"));
    /// <summary>A técnica com o molde aplicado (cópia: a tabela nunca muda). O efeito (Fx) é marcado à parte, em Zone.Damage.</summary>
    public static Skill MstApply(Skill s, MstMod d) => s with
    {
        Mult = s.Mult * d.Mult, Cd = s.Cd * d.Cd, Cost = s.Cost * d.Cost, Targets = s.Targets <= 0 ? s.Targets : Math.Max(1, (int)Math.Round(s.Targets * d.TargetsMul)) + d.Targets, Stun = d.NoStun ? 0 : s.Stun + (s.Stun > 0 ? d.Stun : 0),
        Slow = s.Slow + d.Slow, Leech = s.Leech + d.Leech, BuffT = s.Buff is null ? s.BuffT : Math.Max(.5, s.BuffT + d.BuffT),
    };
    /// <summary>A variação que vale AGORA para esta técnica: a do tipo de arma na mão, se o marco foi alcançado e escolhido.</summary>
    public static MstMod? MstModOf(Character c, string skill)
    {
        if (c.MstPick.Count == 0) return null; var arm = ArmId(c);
        foreach (var v in MstVarsOf(arm)) if (v.Skill == skill && c.MstPick.TryGetValue(arm + ":" + v.At, out var k) && MstLv(c, arm) >= v.At) return MstMods[k == "a" ? v.A : v.B];
        return null;
    }
    public static bool MstPickOk(Character c, string id)
    {
        var i = id.LastIndexOf(':'); if (i <= 0 || !int.TryParse(id[(i + 1)..], out var at)) return false; var arm = id[..i];
        return Arms.TryGetValue(arm, out var a) && a.Cls == c.Cls && MstVarOf(arm, at) is not null && MstLv(c, arm) >= at;
    }
    /// <summary>Herói que já existia antes da v168 não começa do zero: nível de maestria = 20% do nível dele (até 20), no tipo que está na mão (e na armadura, se estiver vestido).</summary>
    public static void MstMigrate(Character c)
    {
        var lv = Math.Min(MstMigMax, (int)Math.Round(c.Level * MstMigPer)); if (lv <= 1) return; var arm = ArmId(c);
        if (!c.Mst.ContainsKey(arm)) c.Mst[arm] = MstTotal(lv); if (ArmorWorn(c) >= MstArmorMin && !c.Mst.ContainsKey(MstArmor)) c.Mst[MstArmor] = MstTotal(lv);
    }
    public static object MstCatalog() => new
    {
        max = MstMax, total = Enumerable.Range(1, MstMax).Select(MstTotal), kill = MstKill, boss = MstBoss, prey = MstPrey, arena = MstArenaWin, swap = MstSwap, armor = MstArmor, armorMin = MstArmorMin, choiceAt = MstChoiceAt,
        marks = MstMarks.Select(m => new { at = m.At, key = m.Key, v = m.V, text = m.Text }), armorMarks = MstArmorMarks.Select(m => new { at = m.At, key = m.Key, v = m.V, text = m.Text }),
        mods = MstMods.Values.ToDictionary(m => m.Id, m => new { name = m.Name, text = m.Text, cd = m.Cd, cost = m.Cost, buffT = m.BuffT }),
        vars = mstByArm.ToDictionary(g => g.Key, g => g.Value.Select(v => new { at = v.At, skill = v.Skill, a = v.A, b = v.B })),
    };
}
