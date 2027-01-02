namespace ReinoArcano.Api.World;

// v166: a assinatura de cada família de monstro comum (as regras e a tabela estão em WorldData.Families.cs).
// Tudo decidido aqui: o jogo só recebe "kin" (id do monstro, o que houve, segundos…) e desenha o aviso.
//   kin bruto <s> <x> <z> <r>     vai descer o golpe pesado nesse círculo            kin errou <s> <herói>    errou: aberto por s segundos
//   kin quebrou <herói> <atord.>  tentou aparar ou aguentar: a guarda quebrou         kin circulo <s> <x> <z> <r>  o chão vai estourar
//   kin cortou <herói>            o canto (cura ou círculo) foi cortado por ele      kin escapou <herói>      saiu do círculo a tempo
//   kin furia <s> · kin abalo <s> a matilha se enfureceu / se abalou                 kin aberta <s>           a guarda do escudeiro abriu
//   kin cansado <s>               o escaramuçador parou para respirar
public partial class Zone
{
    /// <summary>Só nos testes: desliga as assinaturas para medir a luta como era antes.</summary>
    public bool KinOff;
    private readonly Dictionary<string, double> packFell = []; // quando caiu o último de cada bando (dois juntos abalam em vez de enfurecer)

    /// <summary>0 = nada (herói novo demais, mercenário, eco, ou monstro com rancor: esse já tem o sistema dele) · 1 = brando · 2 = cheio.</summary>
    public int KinLevel(Mob m, Player? t) => KinOff || m.Kin is null || m.Rank > 0 || t is null || t.Brain is not null || t.Echo is not null || t.C.Level < Data.KinOffLv ? 0 : m.Risk is not null ? 2 : m.Lv < Data.KinMobLv || t.C.Level < Data.KinHeroLv ? 1 : 2; // v170: em terra de risco a assinatura vale sempre em força total
    // o primeiro especial vem cedo (as lutas são curtas), escalonado para o bando não armar tudo junto; o relógio só anda em luta
    private static void FirstKin(Mob m) { m.KinCd = Data.BruteFirst + m.Id % 4 * .5; m.ZoneCd = Data.ZoneFirst + m.Id % 3 * .7; }
    private static void KinClock(Mob m, double dt) { if (m.Kin is null) return; if (m.State is 2 or 3) { m.KinCd -= dt; m.ZoneCd -= dt; } else if (m.State != 4) FirstKin(m); }
    private static void ResetKin(Mob m) { m.Heavy = false; FirstKin(m); m.ZoneT = 0; m.FuryT = m.GuardDownT = m.TiredT = m.OpenT = -9; m.Fled = 0; m.KinOn = 0; }
    // ficha de ataque: no máximo dois especiais sendo preparados contra o mesmo herói (um só na versão branda)
    private bool Token(Player t, double secs, int level)
    {
        t.KinTok.RemoveAll(x => x <= Now); if (t.KinTok.Count >= (level >= 2 ? Data.KinTokens : Data.KinTokensMild)) return false; t.KinTok.Add(Now + secs); return true;
    }
    private Player? Credit(Mob m) => Now - m.LastT < 2.5 && Players.TryGetValue(m.LastBy, out var p) && !p.Dead && p.Inst == m.Inst ? p : null;
    private void Kin(Mob m, params object[] rest) { object[] e = ["kin", m.Id, .. rest]; Near(m.X, m.Z, m.Inst, o => o.Say(e)); }

    // chamado em Think antes das funções do bando: true = este passo já foi gasto com a assinatura
    private bool Family(Mob m, Player t, double dist, double dt)
    {
        if (m.Kin is null) return false;
        if (m.ZoneT > 0) // círculo armado: ele fica parado cantando até estourar
        {
            m.State = 3; if ((m.ZoneT -= dt) > 0) return true; m.State = 2; m.AtkCd = Math.Max(m.AtkCd, Data.ZoneRest); var lv = KinLevel(m, t); var hit = false;
            foreach (var p in Players.Values.ToArray()) if (p.Inst == m.Inst && !p.Dead && Dist(p.X, p.Z, m.ZoneX, m.ZoneZ) <= Data.ZoneR) { var hp = p.Hp; Hurt(p, m, m.Dmg * (lv >= 2 ? Data.ZoneMul : Data.ZoneMulMild), Data.ZoneHow); if (p.Id == m.KinOn && p.Hp < hp) hit = true; }
            if (!hit && Players.TryGetValue(m.KinOn, out var who) && !who.Dead && who.Inst == m.Inst) { who.Stam = Math.Min(100, who.Stam + Data.ZoneStam); Kin(m, "escapou", who.Id); }
            m.KinOn = 0; return true;
        }
        var level = KinLevel(m, t); if (level == 0) return false;
        if (m.Kin == "escaramucador" && m.TiredT > Now) { m.State = 2; m.Yaw = Math.Atan2(t.X - m.X, t.Z - m.Z); m.ShotT = 0; return true; } // ofegante: nem recua nem atira
        var mild = level < 2 ? Data.KinMildWind : 1;
        if (m.Kin == "bruto" && m.KinCd <= 0 && m.AtkCd <= .4 && dist <= m.Reach + .8 && (m.Inst != 0 || Walls.Clear(m.X, m.Z, t.X, t.Z)))
        {
            var wind = Data.BruteWind * mild; if (!Token(t, wind + Data.KinHold, level)) { m.KinCd = .6; return false; }
            m.Heavy = true; m.HeavyAt = Now + wind; m.WindT = wind; m.State = 3; m.AtkCd = wind + Data.BruteAfter; m.KinOn = t.Id; m.KinCd = (Data.BruteCdMin + rng.NextDouble() * (Data.BruteCdMax - Data.BruteCdMin)) * (level < 2 ? Data.KinMildCd : 1);
            m.Yaw = Math.Atan2(t.X - m.X, t.Z - m.Z); var (x, z, r) = HeavyArea(m); Kin(m, "bruto", Math.Round(wind, 2), Math.Round(x, 1), Math.Round(z, 1), Math.Round(r, 1)); return true;
        }
        if (m.Kin == "conjurador" && m.ZoneCd <= 0 && m.CastT <= 0 && m.ShotT <= 0 && dist < Tactics.ShotFar && (m.Inst != 0 || Walls.Clear(m.X, m.Z, t.X, t.Z)))
        {
            var fuse = Data.ZoneFuse * mild; if (!Token(t, fuse + Data.KinHold, level)) { m.ZoneCd = .6; return false; }
            m.ZoneT = fuse; m.ZoneX = t.X; m.ZoneZ = t.Z; m.KinOn = t.Id; m.CastHit = 0; m.State = 3; m.ZoneCd = (Data.ZoneCdMin + rng.NextDouble() * (Data.ZoneCdMax - Data.ZoneCdMin)) * (level < 2 ? Data.KinMildCd : 1);
            m.Yaw = Math.Atan2(t.X - m.X, t.Z - m.Z); Kin(m, "circulo", Math.Round(fuse, 2), Math.Round(m.ZoneX, 1), Math.Round(m.ZoneZ, 1), Data.ZoneR); return true;
        }
        return false;
    }

    // atordoado, morto ou voltando para casa: o que ele preparava não sai (e quem cortou o círculo é premiado)
    private void KinDrop(Mob m, Player? by) { if (m.Heavy) { m.Heavy = false; m.KinOn = 0; Kin(m, "parou"); } if (m.ZoneT > 0) CutZone(m, by); }

    // ---------- bruto ----------
    // o golpe cai num círculo à frente dele, travado na hora do aviso: um passo para o lado ou para trás já tira o herói de lá
    private static (double X, double Z, double R) HeavyArea(Mob m) => (m.X + Math.Sin(m.Yaw) * m.Reach * .75, m.Z + Math.Cos(m.Yaw) * m.Reach * .75, m.Reach * .6 + .7);
    private void HeavyLand(Mob m)
    {
        m.Heavy = false; m.State = 2; var (x, z, r) = HeavyArea(m); var full = true; Player? aim = null; var hit = false;
        if (Players.TryGetValue(m.KinOn, out var t) && !t.Dead && t.Inst == m.Inst) { aim = t; full = KinLevel(m, t) >= 2; }
        foreach (var p in Players.Values.ToArray())
        {
            if (p.Inst != m.Inst || p.Dead || p.Safe || Dist(p.X, p.Z, x, z) > r) continue; var hp = p.Hp;
            if (p.InvulnT <= 0 && (Now <= p.ParryT || Active(p, "wall") || Active(p, "ward"))) // tentou aparar ou aguentar: não segura
            {
                var stun = Now <= p.ParryT && full && Now >= p.StunImm ? Data.BruteStun : 0; p.ParryT = -9;
                if (stun > 0) { p.StunT = Math.Max(p.StunT, stun); p.StunImm = Now + 4; p.Budget = 0; p.Say("stun", stun); }
                Near(p.X, p.Z, p.Inst, o => o.Say("kin", m.Id, "quebrou", p.Id, stun));
            }
            Hurt(p, m, m.Dmg * (full ? Data.BruteMul : Data.BruteMulMild), Data.BruteHow); if (p == aim && p.Hp < hp) hit = true;
        }
        m.KinOn = 0; if (hit || aim is null || !m.Alive) return;
        // errou o alvo: fica aberto, e quem saiu da frente recupera o fôlego do passo
        m.Fx["expose"] = (Now + Data.BruteOpen, aim.Id, aim.C.Cls, 0, Now + 99); m.OpenT = Now + Data.BruteOpen; m.AtkCd = Math.Max(m.AtkCd, Data.BruteRest); aim.Stam = Math.Min(100, aim.Stam + Data.BruteStam); Kin(m, "errou", Data.BruteOpen, aim.Id); OpenGap(aim, m);
    }

    // ---------- matilha ----------
    private double PackMul(Mob m, Player p)
    {
        if (m.Kin != "matilha") return 1; var lv = KinLevel(m, p); if (lv == 0) return 1; var n = 0;
        foreach (var o in Mobs) if (o != m && o.Alive && o.Camp == m.Camp && o.Inst == m.Inst && o.State is 2 or 3 && Dist(o.X, o.Z, m.X, m.Z) <= Data.PackR && ++n >= Data.PackMax) break;
        return ((lv >= 2 ? Data.PackAlone : Data.PackAloneMild) + (lv >= 2 ? Data.PackEach : Data.PackEachMild) * n) * (m.FuryT > Now ? lv >= 2 ? Data.PackFuryDmg : Data.PackFuryDmgMild : 1);
    }
    private double KinOpen(Mob m) => m.OpenT > Now ? Data.BruteOpenMul : 1; // errou o golpe pesado: além de "exposto" (+20%), leva mais 25% de todo mundo
    private double KinSpeed(Mob m) => m.FuryT > Now ? Data.PackFurySpeed : 1;
    private double KinPace(Mob m) => m.FuryT > Now ? Data.PackFuryPace : 1;
    // morreu um da matilha: os outros se enfurecem. Se dois caem quase juntos (área, controle), o bando se abala em vez disso
    private void KinFell(Mob m)
    {
        if (m.Kin != "matilha" || m.Inst != 0) return; var by = Players.GetValueOrDefault(m.LastBy); var lv = KinLevel(m, by); var swept = Now - packFell.GetValueOrDefault(m.Camp.Id, -99) <= Data.PackSweep; packFell[m.Camp.Id] = Now; if (lv == 0) return;
        foreach (var o in Mobs)
        {
            if (o == m || !o.Alive || o.Camp != m.Camp || o.Kin != "matilha" || o.State is not (2 or 3) || Dist(o.X, o.Z, m.X, m.Z) > Data.PackFuryR) continue;
            if (swept) { o.FuryT = -9; o.SlowT = Math.Max(o.SlowT, Data.PackShaken); Kin(o, "abalo", Data.PackShaken); OpenGap(by, o); }
            else { o.FuryT = Now + Data.PackFury; Kin(o, "furia", Data.PackFury); }
        }
    }

    // ---------- escaramuçador ----------
    // chamado quando ele recua: soma o quanto já correu e, passando do limite, para para respirar
    private void Fled(Mob m, Player t, double far)
    {
        if (m.Kin != "escaramucador" || KinLevel(m, t) == 0) return; m.Fled += far; if (m.Fled < Data.SkirmRun) return;
        m.Fled = 0; m.TiredT = Now + Data.SkirmTired; m.ShotT = 0; Kin(m, "cansado", Data.SkirmTired);
    }

    // ---------- curandeiro e conjurador: golpe forte corta o canto ----------
    private void KinStruck(Player p, Mob m, Skill s, int nth)
    {
        if (m.Kin is null || KinOff || nth > 0 || !Big(s) || !m.Alive) return;
        if (m.CastT > 0) Silence(m, p); if (m.ZoneT > 0) CutZone(m, p);
    }
    private void CutZone(Mob m, Player? by)
    {
        if (m.ZoneT <= 0) return; m.ZoneT = 0; m.KinOn = 0; if (m.State == 3) m.State = 2; m.AtkCd = Math.Max(m.AtkCd, Data.ZoneRest); Kin(m, "cortou", by?.Id ?? 0, 1); CutPrize(by); OpenGap(by, m);
    }
    private void CutPrize(Player? by) { if (by is null || by.Dead) return; by.Mp = Math.Min(100, by.Mp + Data.CutMp); by.Stam = Math.Min(100, by.Stam + Data.CutStam); }

    // ---------- escudeiro ----------
    private bool GuardOpen(Mob m) => m.Kin == "escudeiro" && !KinOff && (m.GuardDownT > Now || m.Fx.ContainsKey("expose"));
    // depois de golpear ele demora a recompor a guarda: é a hora de bater de frente
    private void AfterSwing(Mob m)
    {
        if (m.Kin != "escudeiro" || KinOff || m.Broken || !m.Alive) return; m.GuardDownT = Now + Data.GuardOpenT; Kin(m, "aberta", Data.GuardOpenT);
    }
}
