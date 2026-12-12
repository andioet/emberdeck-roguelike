// Run state and the branching room map: 8 floors of choices that funnel into
// the boss, so every run is a route-planning decision, not a corridor.
import { MAP_FLOORS, PLAYER_MAX_HP, START_GOLD, makeRng, pick, randInt, weightedPick } from './config.js';
import { STARTER_DECK } from './cards.js';

export const ROOM_META = {
  battle:   { icon: '⚔️', label: 'Battle' },
  elite:    { icon: '💀', label: 'Elite — relic!' },
  rest:     { icon: '🏕️', label: 'Rest site' },
  shop:     { icon: '🛒', label: 'Shop' },
  treasure: { icon: '🎁', label: 'Treasure' },
  event:    { icon: '❓', label: 'Strange shrine' },
  boss:     { icon: '👑', label: 'THE ASHEN WARDEN' },
};

export function newRun(seed) {
  const rng = makeRng(seed);
  const run = {
    seed, rng,
    hp: PLAYER_MAX_HP, maxHp: PLAYER_MAX_HP, gold: START_GOLD,
    deck: STARTER_DECK.map((id) => ({ id, up: false })),
    relics: [], floor: -1, nodeId: null,
    stats: { kills: 0, cardsPlayed: 0, damageDealt: 0, goldEarned: 0, rooms: 0 },
    featherUsed: false, over: false, won: false,
  };
  run.map = buildMap(rng);
  return run;
}

function roomKind(rng, floor) {
  if (floor === 0) return 'battle';
  if (floor === MAP_FLOORS - 1) return weightedPick(rng, [
    { v: 'rest', w: 5 }, { v: 'battle', w: 3 }, { v: 'shop', w: 2 } ]);
  return weightedPick(rng, [
    { v: 'battle', w: 46 }, { v: 'elite', w: floor >= 2 ? 14 : 0 },
    { v: 'rest', w: 13 }, { v: 'shop', w: 10 },
    { v: 'treasure', w: 8 }, { v: 'event', w: 12 } ]);
}

export function buildMap(rng) {
  const floors = [];
  for (let f = 0; f < MAP_FLOORS; f++) {
    const width = f === 0 ? 3 : randInt(rng, 3, 4);
    const row = [];
    for (let i = 0; i < width; i++) {
      row.push({
        id: `f${f}n${i}`, floor: f, index: i,
        x: width === 1 ? 0.5 : 0.11 + (0.78 * i) / (width - 1) + (rng() - 0.5) * 0.07,
        y: 0.945 - (0.845 * f) / MAP_FLOORS,
        kind: roomKind(rng, f), next: [], done: false,
      });
    }
    floors.push(row);
  }
  const boss = { id: 'boss', floor: MAP_FLOORS, index: 0, x: 0.5, y: 0.075, kind: 'boss', next: [], done: false };
  floors.push([boss]);
  // Edges: each node links to the nearest node above, plus a sideways option,
  // and every upper node is guaranteed at least one incoming path.
  for (let f = 0; f < floors.length - 1; f++) {
    const row = floors[f]; const above = floors[f + 1];
    for (const node of row) {
      const sorted = [...above].sort((a, b) => Math.abs(a.x - node.x) - Math.abs(b.x - node.x));
      node.next.push(sorted[0].id);
      if (sorted[1] && rng() < 0.55) node.next.push(sorted[1].id);
    }
    for (const up of above) {
      if (!row.some((n) => n.next.includes(up.id))) {
        const nearest = [...row].sort((a, b) => Math.abs(a.x - up.x) - Math.abs(b.x - up.x))[0];
        nearest.next.push(up.id);
      }
    }
    for (const node of row) node.next = [...new Set(node.next)];
  }
  return floors;
}

export function nodeById(run, id) {
  for (const row of run.map) for (const n of row) if (n.id === id) return n;
  return null;
}

export function reachableNodes(run) {
  if (run.nodeId === null) return run.map[0];
  const cur = nodeById(run, run.nodeId);
  return cur ? cur.next.map((id) => nodeById(run, id)).filter(Boolean) : [];
}

export function hasRelic(run, id) { return run.relics.includes(id); }

export function gainRelic(run, rng, pool) {
  const missing = Object.keys(pool).filter((id) => !hasRelic(run, id));
  if (!missing.length) return null;
  const id = pick(rng, missing);
  run.relics.push(id);
  if (id === 'emberHeart') { run.maxHp += 12; run.hp = Math.min(run.maxHp, run.hp + 12); }
  return id;
}

export function runScore(run) {
  const s = run.stats;
  return s.rooms * 100 + s.kills * 60 + s.damageDealt + s.goldEarned * 2
    + run.deck.length * 15 + run.relics.length * 150 + (run.won ? 1500 : 0) + run.hp * 4;
}
