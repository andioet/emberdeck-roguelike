// Emberdeck tuning constants and the seeded random generator every run uses.
export const GAME_TITLE = 'Emberdeck';
export const PLAYER_MAX_HP = 72;
export const START_GOLD = 60;
export const ENERGY_PER_TURN = 3;
export const HAND_SIZE = 5;
export const MAP_FLOORS = 8; // room floors before the boss floor
export const SHOP_REMOVE_COST = 55;

// mulberry32: tiny deterministic PRNG so a seed always deals the same run.
export function makeRng(seed) {
  let a = seed >>> 0;
  return function rng() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function randInt(rng, lo, hi) { return lo + Math.floor(rng() * (hi - lo + 1)); }
export function pick(rng, arr) { return arr[Math.floor(rng() * arr.length)]; }
export function shuffle(rng, arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
export function weightedPick(rng, entries) {
  const total = entries.reduce((s, e) => s + e.w, 0);
  let roll = rng() * total;
  for (const e of entries) { roll -= e.w; if (roll <= 0) return e.v; }
  return entries[entries.length - 1].v;
}
