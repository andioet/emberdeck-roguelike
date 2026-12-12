// Combat rules: energy, hand, piles, statuses (Burn ticks, Weak softens,
// Vulnerable amplifies), telegraphed enemy turns, relic hooks. The renderer
// only displays what this module decides.
import { ENERGY_PER_TURN, HAND_SIZE, shuffle } from './config.js';
import { statsFor } from './cards.js';
import { encounterFor, rollIntent } from './enemies.js';
import { hasRelic } from './state.js';

export function startCombat(run, kind, floor) {
  const combat = {
    kind, floor, turn: 0, over: false, won: false, busy: false,
    enemies: encounterFor(run.rng, kind, floor),
    drawPile: shuffle(run.rng, run.deck.map((e) => ({ ...e }))),
    hand: [], discard: [], exhaustPile: [],
    energy: 0, block: 0, str: 0, thorns: 0, regen: 0, weak: 0, vuln: 0,
    log: kind === 'boss' ? 'The Ashen Warden rises from the coals!' : 'Enemies approach — read their intents!',
  };
  if (hasRelic(run, 'warDrum')) combat.str += 1;
  if (hasRelic(run, 'thickGloves')) combat.block += 8;
  for (const e of combat.enemies) rollIntent(run.rng, e);
  return combat;
}

export function drawCards(run, combat, n) {
  let drawn = 0;
  for (let i = 0; i < n; i++) {
    if (!combat.drawPile.length) {
      if (!combat.discard.length) break;
      combat.drawPile = shuffle(run.rng, combat.discard);
      combat.discard = [];
    }
    combat.hand.push({ ...combat.drawPile.pop(), justDrawn: true });
    drawn++;
  }
  return drawn;
}

export function beginPlayerTurn(run, combat) {
  combat.turn++;
  combat.energy = ENERGY_PER_TURN;
  if (combat.turn > 1) combat.block = 0;
  if (combat.regen > 0) run.hp = Math.min(run.maxHp, run.hp + combat.regen);
  const n = HAND_SIZE + (combat.turn === 1 && hasRelic(run, 'lantern') ? 1 : 0);
  drawCards(run, combat, n);
  combat.log = `Turn ${combat.turn} — spend ${combat.energy} energy, then End Turn.`;
}

// Damage through block; returns {dealt, blocked} for floating numbers.
export function dealDamage(run, combat, target, raw, isPlayerTarget = false) {
  let amount = raw;
  if (isPlayerTarget && combat.vuln > 0) amount = Math.floor(amount * 1.5);
  if (!isPlayerTarget && target.vuln > 0) amount = Math.floor(amount * 1.5);
  const holder = isPlayerTarget ? combat : target;
  const blocked = Math.min(holder.block, amount);
  holder.block -= blocked;
  const dealt = amount - blocked;
  if (isPlayerTarget) run.hp -= dealt;
  else { target.hp -= dealt; run.stats.damageDealt += dealt; }
  return { dealt, blocked };
}

function checkEnemyDeaths(run, combat, events) {
  for (const e of combat.enemies) {
    if (!e.dead && e.hp <= 0) {
      e.dead = true; e.hp = 0; run.stats.kills++;
      events.push({ type: 'death', enemy: e });
    }
  }
  if (combat.enemies.every((e) => e.dead)) { combat.over = true; combat.won = true; }
}

// Play hand[index] at target (enemy object or null). Returns fx events.
export function playCard(run, combat, index, target) {
  const entry = combat.hand[index];
  const s = statsFor(entry);
  const events = [];
  if (!entry || combat.energy < s.cost || combat.over) return events;
  combat.energy -= s.cost;
  combat.hand.splice(index, 1);
  run.stats.cardsPlayed++;
  const targets = s.aoe ? combat.enemies.filter((e) => !e.dead) : target ? [target] : [];
  const burnBonus = hasRelic(run, 'emberCharm') ? 1 : 0;

  for (const t of targets) {
    if (s.dmg || s.dmgFromBlock) {
      const hits = s.hits || 1;
      for (let h = 0; h < hits && !t.dead; h++) {
        let raw = s.dmgFromBlock ? combat.block : s.dmg + combat.str + (hasRelic(run, 'whetstone') ? 1 : 0);
        if (s.bonusVsVuln && t.vuln > 0) raw += s.bonusVsVuln;
        if (combat.weak > 0) raw = Math.floor(raw * 0.75);
        const r = dealDamage(run, combat, t, raw);
        events.push({ type: 'hit', enemy: t, ...r, big: raw >= 14 });
        checkEnemyDeaths(run, combat, events);
      }
    }
    if (!t.dead) {
      if (s.burn) { t.burn += s.burn + burnBonus; events.push({ type: 'burn', enemy: t, n: s.burn + burnBonus }); }
      if (s.weak) t.weak += s.weak;
      if (s.vuln) t.vuln += s.vuln;
    }
  }
  if (s.block) { combat.block += s.block; events.push({ type: 'block', n: s.block }); }
  if (s.blockPerCard) {
    const gained = s.blockPerCard * (combat.hand.length + 1);
    combat.block += gained; events.push({ type: 'block', n: gained });
  }
  if (s.str) { combat.str += s.str; events.push({ type: 'power' }); }
  if (s.thorns) { combat.thorns += s.thorns; events.push({ type: 'power' }); }
  if (s.regen) { combat.regen += s.regen; events.push({ type: 'power' }); }
  if (s.energy) combat.energy += s.energy;
  if (s.heal) { run.hp = Math.min(run.maxHp, run.hp + s.heal); events.push({ type: 'heal', n: s.heal }); }
  if (s.draw) { drawCards(run, combat, s.draw); events.push({ type: 'draw' }); }

  if (s.type === 'power' || s.exhaust) combat.exhaustPile.push(entry);
  else combat.discard.push(entry);
  combat.log = `Played ${s.name}.`;
  return events;
}

// Enemy phase: burn ticks first, then each living enemy executes the intent
// it telegraphed, then rolls its next one. Returns fx events in order.
export function enemyPhase(run, combat) {
  const events = [];
  combat.discard.push(...combat.hand);
  combat.hand = [];
  for (const e of combat.enemies) {
    if (e.dead) continue;
    e.block = 0;
    if (e.burn > 0) {
      const r = dealDamage(run, combat, e, e.burn);
      events.push({ type: 'burnTick', enemy: e, ...r });
      e.burn = Math.max(0, e.burn - 1);
      checkEnemyDeaths(run, combat, events);
      if (combat.over) return events;
    }
    const m = e.intent;
    if (m.kind === 'attack') {
      const hits = m.hits || 1;
      for (let h = 0; h < hits; h++) {
        let raw = m.dmg + e.str;
        if (e.weak > 0) raw = Math.floor(raw * 0.75);
        const r = dealDamage(run, combat, null, raw, true);
        events.push({ type: 'playerHit', enemy: e, ...r, big: raw >= 14 });
        if (combat.thorns > 0 && !e.dead) {
          const tr = dealDamage(run, combat, e, combat.thorns);
          events.push({ type: 'thorns', enemy: e, ...tr });
          checkEnemyDeaths(run, combat, events);
        }
        if (run.hp <= 0) break;
      }
    } else if (m.kind === 'defend') {
      e.block += m.block; events.push({ type: 'enemyBlock', enemy: e, n: m.block });
    } else if (m.kind === 'buff') {
      e.str += m.str; events.push({ type: 'enemyBuff', enemy: e, n: m.str });
    } else if (m.kind === 'debuff') {
      if (m.weak) combat.weak += m.weak;
      if (m.vuln) combat.vuln += m.vuln;
      events.push({ type: 'debuff', enemy: e });
    }
    if (e.weak > 0) e.weak--;
    if (e.vuln > 0) e.vuln--;
    if (!e.dead) rollIntent(run.rng, e);
    if (run.hp <= 0 || combat.over) break;
  }
  if (combat.weak > 0) combat.weak--;
  if (combat.vuln > 0) combat.vuln--;
  return events;
}

export function combatGold(run, combat) {
  const base = combat.kind === 'boss' ? 120 : combat.kind === 'elite' ? 55 : 22 + combat.floor * 4;
  return base + (hasRelic(run, 'luckyCoin') ? 8 : 0);
}
