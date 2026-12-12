// The card pool. Every card is plain data; combat.js interprets the effect
// fields, render.js turns them into readable rules text, so a card can never
// promise one thing and do another. Upgraded copies bump their numbers.
export const CARDS = {
  strike:      { name: 'Strike',       cost: 1, type: 'attack', rarity: 'starter',  art: '🗡️', dmg: 6 },
  defend:      { name: 'Defend',       cost: 1, type: 'skill',  rarity: 'starter',  art: '🛡️', block: 5 },
  kindle:      { name: 'Kindle',       cost: 1, type: 'attack', rarity: 'starter',  art: '🔥', dmg: 4, burn: 2 },
  heavyChop:   { name: 'Heavy Chop',   cost: 2, type: 'attack', rarity: 'common',   art: '🪓', dmg: 15 },
  quickJab:    { name: 'Quick Jab',    cost: 0, type: 'attack', rarity: 'common',   art: '👊', dmg: 4 },
  emberToss:   { name: 'Ember Toss',   cost: 1, type: 'attack', rarity: 'common',   art: '☄️', dmg: 5, burn: 3 },
  sweep:       { name: 'Sweep',        cost: 1, type: 'attack', rarity: 'common',   art: '🌪️', dmg: 6, aoe: true },
  flurry:      { name: 'Flurry',       cost: 2, type: 'attack', rarity: 'common',   art: '💨', dmg: 4, hits: 3 },
  guardUp:     { name: 'Guard Up',     cost: 1, type: 'skill',  rarity: 'common',   art: '🧱', block: 9 },
  ironSkin:    { name: 'Iron Skin',    cost: 2, type: 'skill',  rarity: 'common',   art: '⛓️', block: 15 },
  sap:         { name: 'Sap Strength', cost: 1, type: 'skill',  rarity: 'common',   art: '🕸️', weak: 2 },
  stoke:       { name: 'Stoke',        cost: 0, type: 'skill',  rarity: 'common',   art: '♨️', energy: 1, exhaust: true },
  bandage:     { name: 'Bandage',      cost: 1, type: 'skill',  rarity: 'common',   art: '🩹', heal: 7, exhaust: true },
  cinderBrand: { name: 'Cinder Brand', cost: 1, type: 'attack', rarity: 'uncommon', art: '♨️', dmg: 6, vuln: 2 },
  moltenSlam:  { name: 'Molten Slam',  cost: 2, type: 'attack', rarity: 'uncommon', art: '🌋', dmg: 11, burn: 4 },
  shieldBash:  { name: 'Shield Bash',  cost: 1, type: 'attack', rarity: 'uncommon', art: '🔰', dmgFromBlock: true },
  warChant:    { name: 'War Chant',    cost: 1, type: 'power',  rarity: 'uncommon', art: '📯', str: 2 },
  thornCoat:   { name: 'Thorn Coat',   cost: 1, type: 'power',  rarity: 'uncommon', art: '🌵', thorns: 3 },
  deepBreath:  { name: 'Deep Breath',  cost: 0, type: 'skill',  rarity: 'uncommon', art: '🍃', draw: 2, exhaust: true },
  secondWind:  { name: 'Second Wind',  cost: 1, type: 'skill',  rarity: 'uncommon', art: '🌬️', blockPerCard: 3 },
  fanFlames:   { name: 'Fan the Flames', cost: 1, type: 'skill', rarity: 'uncommon', art: '🪭', burn: 3, aoe: true },
  inferno:     { name: 'Inferno',      cost: 2, type: 'attack', rarity: 'rare',     art: '🔥', dmg: 12, burn: 3, aoe: true },
  executioner: { name: 'Executioner',  cost: 2, type: 'attack', rarity: 'rare',     art: '⚔️', dmg: 17, bonusVsVuln: 12 },
  phoenixHeart:{ name: 'Phoenix Heart',cost: 2, type: 'power',  rarity: 'rare',     art: '❤️‍🔥', regen: 3, str: 1 },
  cataclysm:   { name: 'Cataclysm',    cost: 3, type: 'attack', rarity: 'rare',     art: '💥', dmg: 26, aoe: true, exhaust: true },
  timeEmber:   { name: 'Time Ember',   cost: 0, type: 'skill',  rarity: 'rare',     art: '⏳', energy: 2, draw: 1, exhaust: true },
};

export const STARTER_DECK = [
  'strike', 'strike', 'strike', 'strike', 'strike',
  'defend', 'defend', 'defend', 'defend', 'kindle',
];

// Relics: passive run-long bonuses, shown as chips and applied in combat.
export const RELICS = {
  emberHeart:  { name: 'Ember Heart',   icon: '❤️', text: '+12 max HP, heal 12 now' },
  luckyCoin:   { name: 'Lucky Coin',    icon: '🪙', text: 'Enemies drop +8 gold' },
  warDrum:     { name: 'War Drum',      icon: '🥁', text: 'Start each fight with +1 Strength' },
  thickGloves: { name: 'Thick Gloves',  icon: '🧤', text: 'Start each fight with 8 Block' },
  whetstone:   { name: 'Sharp Whetstone', icon: '🔪', text: 'Attacks deal +1 damage' },
  lantern:     { name: 'Bright Lantern', icon: '🏮', text: 'Draw +1 card on turn 1' },
  phoenixFeather: { name: 'Phoenix Feather', icon: '🪶', text: 'Revive once at 30% HP' },
  emberCharm:  { name: 'Ember Charm',   icon: '🧿', text: 'Burn you apply is +1' },
};

// A deck entry is {id, up}. statsFor resolves the numbers combat uses.
export function statsFor(entry) {
  const base = CARDS[entry.id];
  const s = { ...base, id: entry.id, up: !!entry.up };
  if (entry.up) {
    if (s.dmg) s.dmg += 3;
    if (s.block) s.block += 3;
    if (s.burn) s.burn += 1;
    if (s.heal) s.heal += 3;
    if (s.weak) s.weak += 1;
    if (s.vuln) s.vuln += 1;
    if (s.str) s.str += 1;
    if (s.thorns) s.thorns += 2;
    if (s.regen) s.regen += 1;
    if (s.blockPerCard) s.blockPerCard += 1;
    if (s.bonusVsVuln) s.bonusVsVuln += 4;
    s.name = `${base.name}+`;
  }
  return s;
}

export function needsTarget(stats) {
  return !stats.aoe && (stats.dmg || stats.burn || stats.weak || stats.vuln);
}

// Rules text generated from the same numbers combat applies.
export function cardText(stats) {
  const parts = [];
  if (stats.dmgFromBlock) parts.push('Deal damage equal to your <b>Block</b>.');
  if (stats.dmg) {
    const hits = stats.hits ? ` ${stats.hits} times` : '';
    parts.push(`Deal <b>${stats.dmg}</b> damage${hits}${stats.aoe ? ' to <b>ALL</b> enemies' : ''}.`);
  }
  if (stats.bonusVsVuln) parts.push(`+<b>${stats.bonusVsVuln}</b> if the target is Vulnerable.`);
  if (stats.burn) parts.push(`Apply <b>${stats.burn} Burn</b>${stats.aoe ? ' to ALL enemies' : ''}.`);
  if (stats.weak) parts.push(`Apply <b>${stats.weak} Weak</b>.`);
  if (stats.vuln) parts.push(`Apply <b>${stats.vuln} Vulnerable</b>.`);
  if (stats.block) parts.push(`Gain <b>${stats.block} Block</b>.`);
  if (stats.blockPerCard) parts.push(`Gain <b>${stats.blockPerCard} Block</b> per card in hand.`);
  if (stats.str) parts.push(`Gain <b>${stats.str} Strength</b>.`);
  if (stats.thorns) parts.push(`Gain <b>${stats.thorns} Thorns</b>.`);
  if (stats.regen) parts.push(`Gain <b>${stats.regen} Regen</b>.`);
  if (stats.energy) parts.push(`Gain <b>${stats.energy} Energy</b>.`);
  if (stats.draw) parts.push(`Draw <b>${stats.draw}</b> card${stats.draw > 1 ? 's' : ''}.`);
  if (stats.heal) parts.push(`Heal <b>${stats.heal} HP</b>.`);
  if (stats.exhaust) parts.push('<i>Exhaust.</i>');
  return parts.join(' ');
}

export function rewardPool(rng, count, ownedIds) {
  const byRarity = { common: [], uncommon: [], rare: [] };
  for (const [id, c] of Object.entries(CARDS)) {
    if (byRarity[c.rarity]) byRarity[c.rarity].push(id);
  }
  const out = [];
  let guard = 0;
  while (out.length < count && guard++ < 200) {
    const roll = rng();
    const rarity = roll < 0.58 ? 'common' : roll < 0.88 ? 'uncommon' : 'rare';
    const pool = byRarity[rarity].filter((id) => !out.includes(id));
    if (!pool.length) continue;
    out.push(pool[Math.floor(rng() * pool.length)]);
  }
  void ownedIds;
  return out;
}
