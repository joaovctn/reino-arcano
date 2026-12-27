// Em que região o herói está: a mesma conta do servidor (Zone.Regions.cs). Pura, testada no Node.
export const regionOf = (x, z) => x > 1100 ? 'ceu' : x < -300 && z < -440 ? 'picos' : x > 420 && z > 460 ? 'pantano' : x * x + z * z < 300 * 300 ? 'campos' : 'fronteira';
export const regionPct = (def, row) => Math.floor((row?.done?.length || 0) / Math.max(1, def.goals.length) * 100);
