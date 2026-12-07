// Poses do mago (Parte B, item 3): sentar na montaria.
// Puro — só mexe nas rotações do rig, sem three: roda no Node.
// O mago nasce olhando para +Z local; perna para frente é rotation.x negativo
// (o pé desce em -Y e o giro leva ele para +Z), e o joelho compensa para a
// canela voltar a apontar para baixo. Braços para frente segurando as rédeas
// (o da direita segura o cajado) e tronco levemente inclinado.
export const SEATED_POSE = { thigh: -1.35, knee: 1.35, arm: -0.9, armStaff: -0.8, elbow: -0.5, elbowStaff: -0.4, torsoLean: 0.18 };
export function applySeatedPose(rig) {
  if (!rig?.legs?.[0] || !rig?.knees?.[0] || !rig?.arms?.[0] || !rig?.elbows?.[0] || !rig?.torso) return false;
  for (let i = 0; i < 2; i++) {
    rig.legs[i].rotation.x = SEATED_POSE.thigh; // coxa para frente, na horizontal
    rig.knees[i].rotation.x = SEATED_POSE.knee; // canela para baixo de novo
  }
  rig.arms[0].rotation.x = SEATED_POSE.arm;
  rig.arms[1].rotation.x = SEATED_POSE.armStaff; // braço do cajado
  rig.elbows[0].rotation.x = SEATED_POSE.elbow;
  rig.elbows[1].rotation.x = SEATED_POSE.elbowStaff;
  rig.torso.rotation.x = SEATED_POSE.torsoLean;
  return true;
}
