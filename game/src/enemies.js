// Enemy species and their telegraphed move patterns. Every enemy always shows
// its next intent (attack damage, defend, buff or debuff) before you commit,
// which is the planning heart of the game.
import { randInt, pick } from './config.js';

export const SPECIES = {
  sootImp:    { name: 'Soot Imp',     art: '👺', hp: [24, 30], moves: [
    { kind: 'attack', dmg: 6 }, { kind: 'attack', dmg: 8 }, { kind: 'buff', str: 2 } ] },
  cinderHound:{ name: 'Cinder Hound', art: '🐺', hp: [30, 38], moves: [
    { kind: 'attack', dmg: 5, hits: 2 }, { kind: 'attack', dmg: 10 } ] },
  ashArcher:  { name: 'Ash Archer',   art: '🏹', hp: [26, 34], moves: [
    { kind: 'attack', dmg: 9 }, { kind: 'debuff', weak: 2 }, { kind: 'attack', dmg: 7 } ] },
  gloomBat:   { name: 'Gloom Bat',    art: '🦇', hp: [20, 26], moves: [
    { kind: 'attack', dmg: 4, hits: 3 }, { kind: 'defend', block: 8 } ] },
  coalGolem:  { name: 'Coal Golem',   art: '🗿', hp: [52, 64], moves: [
    { kind: 'attack', dmg: 13 }, { kind: 'defend', block: 12 }, { kind: 'attack', dmg: 9 } ] },
  emberWitch: { name: 'Ember Witch',  art: '🧙', hp: [44, 54], moves: [
    { kind: 'debuff', vuln: 2 }, { kind: 'attack', dmg: 11 }, { kind: 'buff', str: 3 } ] },
  rustKnight: { name: 'Rust Knight',  art: '♞', hp: [68, 80], elite: true, moves: [
    { kind: 'attack', dmg: 12 }, { kind: 'defend', block: 16 }, { kind: 'attack', dmg: 7, hits: 2 } ] },
  slagBrute:  { name: 'Slag Brute',   art: '👹', hp: [84, 96], elite: true, moves: [
    { kind: 'buff', str: 3 }, { kind: 'attack', dmg: 16 }, { kind: 'attack', dmg: 18 } ] },
  ashenWarden:{ name: 'The Ashen Warden', art: '🧌', hp: [150, 150], boss: true, moves: [
    { kind: 'attack', dmg: 14 }, { kind: 'debuff', weak: 2 }, { kind: 'attack', dmg: 8, hits: 2 },
    { kind: 'defend', block: 20 }, { kind: 'buff', str: 3 }, { kind: 'attack', dmg: 20 } ] },
};

const NORMAL = ['sootImp', 'cinderHound', 'ashArcher', 'gloomBat', 'coalGolem', 'emberWitch'];
const ELITE = ['rustKnight', 'slagBrute'];

export function makeEnemy(rng, speciesId, floor) {
  const sp = SPECIES[speciesId];
  const scale = 1 + floor * 0.07;
  const hp = Math.round(randInt(rng, sp.hp[0], sp.hp[1]) * scale);
  return {
    species: speciesId, name: sp.name, art: sp.art, elite: !!sp.elite, boss: !!sp.boss,
    hp, maxHp: hp, block: 0, str: 0, burn: 0, weak: 0, vuln: 0,
    moveIndex: randInt(rng, 0, sp.moves.length - 1), intent: null, dead: false,
  };
}

// Choose and store the intent the player sees during their turn.
export function rollIntent(rng, enemy) {
  const sp = SPECIES[enemy.species];
  enemy.moveIndex = (enemy.moveIndex + 1) % sp.moves.length;
  if (rng() < 0.25) enemy.moveIndex = randInt(rng, 0, sp.moves.length - 1);
  enemy.intent = { ...sp.moves[enemy.moveIndex] };
  return enemy.intent;
}

export function intentLabel(enemy) {
  const m = enemy.intent;
  if (!m) return { icon: '❔', text: '?', sub: '' };
  if (m.kind === 'attack') {
    const per = Math.max(0, Math.floor((m.dmg + enemy.str) * (enemy.weak > 0 ? 0.75 : 1)));
    return { icon: '⚔️', text: m.hits ? `${per}×${m.hits}` : `${per}`, sub: 'ATTACK' };
  }
  if (m.kind === 'defend') return { icon: '🛡️', text: `${m.block}`, sub: 'DEFEND' };
  if (m.kind === 'buff') return { icon: '💪', text: `+${m.str} STR`, sub: 'BUFF' };
  if (m.kind === 'debuff') {
    return m.weak
      ? { icon: '🕸️', text: `${m.weak} WEAK`, sub: 'DEBUFF' }
      : { icon: '💔', text: `${m.vuln} VULN`, sub: 'DEBUFF' };
  }
  return { icon: '❔', text: '?', sub: '' };
}

// Encounter tables per room kind; deeper floors field bigger packs.
export function encounterFor(rng, kind, floor) {
  if (kind === 'boss') return [makeEnemy(rng, 'ashenWarden', 0)];
  if (kind === 'elite') {
    const pack = [makeEnemy(rng, pick(rng, ELITE), floor)];
    if (floor >= 5) pack.push(makeEnemy(rng, pick(rng, NORMAL.slice(0, 4)), floor));
    return pack;
  }
  const count = floor === 0 ? 1 : floor < 3 ? randInt(rng, 1, 2) : randInt(rng, 2, 3);
  const pool = floor < 2 ? NORMAL.slice(0, 4) : NORMAL;
  return Array.from({ length: count }, () => makeEnemy(rng, pick(rng, pool), floor));
}
