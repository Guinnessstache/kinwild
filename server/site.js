// Picks the city's place before the world is built. Player buildings always win: a spot with anything built close by is never used.
// The choice is saved, so the city never moves afterwards.
export const SPOTS = [[300, 40], [300, -80], [400, -20], [-400, 0], [-240, -200], [-120, 360], [-200, -360]], CLEAR = 175;
export async function pickSite(db) {
  const had = await db.load('city'), w = await db.load('world'), built = w?.structs || [];
  let s = had && Array.isArray(had.site) ? had.site : null;
  if (!s) { s = SPOTS.find(([x, z]) => !built.some(b => Math.hypot(b.x - x, b.z - z) < CLEAR)); if (!s) { console.error('City: every spot has player buildings near it, so there is no city in this world'); s = [0, 0, 0]; } await db.save('city', { site: s }); }
  globalThis.KW_SITE = s; console.log(`City at ${s[0]}, ${s[1]}; nearest player building ${Math.round(Math.min(...built.map(b => Math.hypot(b.x - s[0], b.z - s[1])), 9999))} m away`); return s;
}
