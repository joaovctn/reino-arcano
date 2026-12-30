namespace ReinoArcano.Api.World;

// O exército do Mago das Trevas. Os mortos não são corpos no servidor: são os golpes de "Erguer Mortos" que o jogo vai mandando
// enquanto a técnica dura. Aqui cada golpe ganha a função de quem o deu, em rodízio (o servidor decide, não o jogo):
//   Guardião  bate mais fraco e deixa lento.   Ceifador  bate forte e amaldiçoa.   Arqueiro  enfraquece o golpe do monstro.
// Com o exército de pé, o Guardião fica com parte do dano que ia para o mago; o Xamã cura um pouco por segundo (mais com a maestria).
public partial class Zone
{
    public const double ArmyGuard = .8, GuardHit = .8, ReaperHit = 1.5, BowHit = .9, GuardSlow = 1.5, ShamanHeal = .012, ShamanMaster = .02;
    public bool ArmyUp(Player p) { if (p.C.Cls != "dark_mage") return false; foreach (var w in p.Windows) if (w.S.Id == "raise_dead" && w.Until > Now && w.Left > 0) return true; return false; }
    private double Bone(Player p, Mob m)
    {
        switch (p.BoneN++ % 3)
        {
            case 0: m.SlowT = Math.Max(m.SlowT, GuardSlow); return GuardHit;
            case 1: Mark(p, m, "curse"); return ReaperHit;
            default: Mark(p, m, "weak"); return BowHit;
        }
    }
    private void TickArmy(Player p, double dt)
    {
        if (!ArmyUp(p) || MatchOf(p) is not null) return; p.Buffs["exercito"] = Now + .4;
        Heal(p, p.C.MaxHp * (MasterOf(p, "raise_dead") is not null ? ShamanMaster : ShamanHeal) * dt, false); // o Xamã
    }
}
