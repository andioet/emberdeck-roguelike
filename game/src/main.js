// Emberdeck controller: screens (menu, map, combat, reward, shop, rest,
// shrine, treasure, run end), mouse + keyboard input, screenshot staging.
import { SHOP_REMOVE_COST, randInt } from './config.js';
import { CARDS, RELICS, needsTarget, rewardPool, statsFor } from './cards.js';
import { beginPlayerTurn, combatGold, enemyPhase, playCard, startCombat } from './combat.js';
import { gainRelic, hasRelic, newRun, nodeById, runScore } from './state.js';
import { $, $$, cardHtml, fighterHtml, floatText, mapHtml, playerHtml, relicChips, topbarHtml } from './render.js';
import { muted, sfx, toggleMute } from './audio.js';

const params = new URLSearchParams(location.search);
let run = null;
let screen = 'menu';
let combat = null;
let selected = -1;
let reward = null;   // {choices, gold, relicId, after}
let shop = null;     // {cards:[{id,price,sold}], relicId, relicPrice, removed}
let overlayMode = null;

const screenEl = $('#screen');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

function toast(msg) {
  const t = $('#toast');
  t.textContent = msg; t.classList.remove('hidden');
  clearTimeout(t._timer);
  t._timer = setTimeout(() => t.classList.add('hidden'), 2200);
}

function syncTopbar() {
  $('#run-stats').innerHTML = run ? topbarHtml(run) : '<span>Descend. Build. Burn.</span>';
  $('#deck-count').textContent = run ? run.deck.length : 10;
  $('#btn-sound').textContent = muted ? '🔇' : '🔊';
}

function show(html) { screenEl.innerHTML = html; syncTopbar(); }

/* ---------------- menu ---------------- */
function showMenu() {
  screen = 'menu'; combat = null;
  const hero = [{ id: 'inferno' }, { id: 'kindle', up: true }, { id: 'warChant' }]
    .map((e) => cardHtml(e)).join('');
  show(`<div class="menu">
    <h1 class="title">EMBERDECK</h1>
    <div class="subtitle">A roguelike deckbuilder descent into the Ashen Court</div>
    <div class="hero-cards">${hero}</div>
    <p class="howto">You are the <b>Lantern-Smith</b>. Climb a branching map of <b>9 floors</b>,
      read every enemy's <b>intent</b> before it strikes, spend <b>3 energy</b> a turn from your
      hand, and draft a deck that can fell <b>The Ashen Warden</b>. Burn ticks, Weak softens,
      Vulnerable amplifies — combine them or die in the coals.</p>
    <div class="menu-row">
      <button class="big-btn" id="btn-start">▶ &nbsp;BEGIN THE DESCENT</button>
      <button class="ghost-btn" id="btn-how">How to play</button>
    </div>
    <div class="seed-note">Mouse or keyboard: <kbd>1</kbd>–<kbd>9</kbd> play cards · <kbd>E</kbd> end turn ·
      <kbd>D</kbd> deck · <kbd>Tab</kbd> map · <kbd>M</kbd> mute</div>
  </div>`);
  $('#btn-start').onclick = () => { sfx.click(); startRun(randInt(Math.random, 1, 999999)); };
  $('#btn-how').onclick = showHelp;
}

function showHelp() {
  overlayMode = 'help';
  const o = $('#overlay');
  o.innerHTML = `<h2>HOW TO PLAY</h2><div class="sub">One run, nine floors, one deck you build as you go.</div>
    <div class="howto" style="text-align:left">
      <p>🗺 <b>Map:</b> pick a glowing room each floor — battles, elites (relics!), rest sites,
      shops, treasure and shrines. The crown is the boss; killing it wins the run.</p><br>
      <p>⚔️ <b>Combat:</b> you draw 5 cards and get <b>3 energy</b> each turn. Click a card to play it;
      attack cards then ask for a target — click an enemy. The badge over each enemy is its
      <b>intent</b>: exactly what it will do after you press <b>End Turn</b>.</p><br>
      <p>🛡️ <b>Block</b> absorbs damage and resets each turn. 🔥 <b>Burn</b> ticks at the start of the
      enemy turn. 🕸️ <b>Weak</b> cuts attack damage by 25%. 💔 <b>Vulnerable</b> takes +50% damage.</p><br>
      <p>🂠 After each fight, draft 1 of 3 cards (or skip — a lean deck draws its best cards more often).
      Rest sites heal or upgrade a card. Death is permanent; the next descent deals a new map.</p>
    </div><br><button class="big-btn" id="ov-close">GOT IT</button>`;
  o.classList.remove('hidden');
  $('#ov-close').onclick = closeOverlay;
}

function closeOverlay() { overlayMode = null; $('#overlay').classList.add('hidden'); }

function showDeckOverlay() {
  if (!run) return;
  overlayMode = 'deck';
  const o = $('#overlay');
  const sorted = [...run.deck].sort((a, b) => CARDS[a.id].name.localeCompare(CARDS[b.id].name));
  o.innerHTML = `<h2>YOUR DECK — ${run.deck.length} CARDS</h2>
    <div class="sub">${run.relics.length ? 'Relics: ' + run.relics.map((id) => `${RELICS[id].icon} ${RELICS[id].name}`).join(' · ') : 'No relics yet — elites drop them.'}</div>
    <div class="deck-grid">${sorted.map((e) => cardHtml(e)).join('')}</div>
    <button class="ghost-btn" id="ov-close">Close (Esc)</button>`;
  o.classList.remove('hidden');
  $('#ov-close').onclick = closeOverlay;
}

function showMapOverlay() {
  if (!run || screen === 'map') return;
  overlayMode = 'map';
  const o = $('#overlay');
  o.innerHTML = `${mapHtml(run, false)}<button class="ghost-btn" id="ov-close">Close (Esc)</button>`;
  o.classList.remove('hidden');
  $('#ov-close').onclick = closeOverlay;
}

/* ---------------- run flow ---------------- */
function startRun(seed) {
  run = newRun(seed);
  showMap();
}

function showMap() {
  screen = 'map'; combat = null; selected = -1;
  show(mapHtml(run, true));
  $$('.map-node.reachable').forEach((el) => {
    el.onclick = () => enterNode(nodeById(run, el.dataset.node));
  });
}

function enterNode(node) {
  if (!node) return;
  node.done = true;
  run.nodeId = node.id;
  run.floor = node.floor;
  run.stats.rooms++;
  sfx.click();
  if (node.kind === 'battle' || node.kind === 'elite' || node.kind === 'boss') startFight(node.kind);
  else if (node.kind === 'rest') showRest();
  else if (node.kind === 'shop') showShop();
  else if (node.kind === 'treasure') showTreasure();
  else showEvent();
}

function startFight(kind) {
  combat = startCombat(run, kind, run.floor);
  beginPlayerTurn(run, combat);
  screen = 'combat'; selected = -1;
  sfx.draw();
  renderCombat();
}

/* ---------------- combat ---------------- */
function renderCombat() {
  const targetable = selected >= 0;
  const hand = combat.hand.map((entry, i) => {
    const s = statsFor(entry);
    return cardHtml(entry, {
      index: i, key: i + 1,
      cls: `${i === selected ? 'selected' : ''} ${s.cost > combat.energy ? 'unplayable' : ''} ${entry.justDrawn ? 'drawn' : ''}`,
    });
  }).join('');
  combat.hand.forEach((e) => delete e.justDrawn);
  show(`<div class="combat">
    <div class="arena">
      <div class="combat-log">${combat.log}</div>
      ${playerHtml(run, combat)}
      <div class="enemies">${combat.enemies.map((e) => fighterHtml(run, combat, e, targetable && !e.dead)).join('')}</div>
    </div>
    <div class="target-hint">${targetable ? '🎯 Choose a target — click an enemy (Esc to cancel)' : ''}</div>
    <div class="hand-zone">
      <div class="pile"><div class="pile-icon">🂠</div><div class="pile-n">${combat.drawPile.length}</div>
        <div class="pile-label">DRAW PILE</div></div>
      <div class="hand">${hand || '<div style="color:var(--ink-dim);font-weight:800;padding-bottom:90px">Hand empty — End Turn</div>'}</div>
      <div class="pile"><div class="pile-icon">♻️</div><div class="pile-n">${combat.discard.length}</div>
        <div class="pile-label">DISCARD</div></div>
      <div class="energy">
        <div class="orb"><b>${combat.energy}</b><span>ENERGY</span></div>
        <button class="big-btn end-turn" id="btn-end" ${combat.busy ? 'disabled' : ''}>END TURN ▸</button>
      </div>
    </div>
  </div>`);
  $$('.hand .card').forEach((el) => { el.onclick = () => clickCard(Number(el.dataset.card), el); });
  $$('.fighter.enemy').forEach((el) => {
    el.onclick = () => {
      if (selected >= 0) playSelected(combat.enemies[Number(el.dataset.enemy)]);
    };
  });
  $('#btn-end').onclick = endTurn;
}

async function clickCard(index, el) {
  if (combat.busy || combat.over) return;
  const entry = combat.hand[index];
  if (!entry) return;
  const s = statsFor(entry);
  if (s.cost > combat.energy) { toast(`Not enough energy — ${s.name} costs ${s.cost}, you have ${combat.energy}.`); return; }
  if (needsTarget(s)) {
    selected = selected === index ? -1 : index;
    sfx.click(); renderCombat();
    return;
  }
  selected = index;
  if (el) el.classList.add('playing');
  await wait(240);
  playSelected(null);
}

function playSelected(target) {
  const index = selected;
  selected = -1;
  const events = playCard(run, combat, index, target);
  sfx.play();
  renderCombat();
  showEvents(events);
  if (combat.over && combat.won) setTimeout(winCombat, 750);
}

function showEvents(events) {
  events.forEach((ev, i) => {
    setTimeout(() => {
      const enemyEl = ev.enemy
        ? $(`.fighter.enemy[data-enemy="${combat.enemies.indexOf(ev.enemy)}"]`) : null;
      if (ev.type === 'hit' || ev.type === 'thorns') {
        if (enemyEl) { enemyEl.classList.add('hit'); setTimeout(() => enemyEl.classList.remove('hit'), 380); }
        floatText(enemyEl, ev.dealt > 0 ? `-${ev.dealt}` : 'BLOCKED', ev.dealt > 0 ? '' : 'blocked');
        if (ev.blocked > 0 && ev.dealt > 0) floatText(enemyEl, `🛡️${ev.blocked}`, 'blocked');
        ev.big ? sfx.bigHit() : sfx.hit();
      } else if (ev.type === 'burnTick' || ev.type === 'burn') {
        floatText(enemyEl, `🔥-${ev.dealt ?? ev.n}`, 'burn'); sfx.burn();
      } else if (ev.type === 'playerHit') {
        const p = $('#player-fighter');
        if (p) { p.classList.add('hit'); setTimeout(() => p.classList.remove('hit'), 380); }
        floatText(p, ev.dealt > 0 ? `-${ev.dealt}` : 'BLOCKED', ev.dealt > 0 ? '' : 'blocked');
        if (ev.dealt > 0) { sfx.hurt(); $('#stage').classList.add('shake');
          setTimeout(() => $('#stage').classList.remove('shake'), 320); }
        else sfx.block();
      } else if (ev.type === 'block' || ev.type === 'enemyBlock') {
        floatText(ev.enemy ? enemyEl : $('#player-fighter'), `🛡️+${ev.n}`, 'blocked'); sfx.block();
      } else if (ev.type === 'heal') {
        floatText($('#player-fighter'), `+${ev.n} ❤️`, 'heal'); sfx.heal();
      } else if (ev.type === 'death') {
        floatText(enemyEl, '💀 SLAIN'); sfx.death();
      } else if (ev.type === 'power' || ev.type === 'enemyBuff') sfx.power();
      else if (ev.type === 'debuff') { floatText(enemyEl, '🕸️ CURSED', 'blocked'); sfx.burn(); }
      else if (ev.type === 'draw') sfx.draw();
    }, i * 330);
  });
}

async function endTurn() {
  if (combat.busy || combat.over) return;
  combat.busy = true; selected = -1;
  sfx.turn(); renderCombat();
  await wait(320);
  const events = enemyPhase(run, combat);
  combat.log = run.hp <= 0 ? 'The coals claim another smith…' : 'The enemy strikes — your turn.';
  renderCombat();
  showEvents(events);
  await wait(Math.max(650, events.length * 330 + 350));
  combat.busy = false;
  if (combat.over && combat.won) return winCombat();
  if (run.hp <= 0) return playerDied();
  beginPlayerTurn(run, combat);
  sfx.draw();
  renderCombat();
}

function playerDied() {
  if (hasRelic(run, 'phoenixFeather') && !run.featherUsed) {
    run.featherUsed = true;
    run.hp = Math.ceil(run.maxHp * 0.3);
    toast('🪶 The Phoenix Feather flares — you rise at 30% HP!');
    sfx.heal();
    beginPlayerTurn(run, combat);
    renderCombat();
    return;
  }
  run.over = true; run.won = false;
  sfx.lose();
  showEnd();
}

function winCombat() {
  const gold = combatGold(run, combat);
  run.gold += gold; run.stats.goldEarned += gold;
  const isBoss = combat.kind === 'boss';
  const relicId = (combat.kind === 'elite' || isBoss) ? gainRelic(run, run.rng, RELICS) : null;
  reward = {
    gold, relicId, after: isBoss ? 'win' : 'map',
    choices: isBoss ? [] : rewardPool(run.rng, 3),
  };
  sfx.gold();
  showReward();
}

/* ---------------- reward / rest / shop / treasure / event ---------------- */
function showReward() {
  screen = 'reward';
  const relicLine = reward.relicId
    ? `<div class="relic-banner">${RELICS[reward.relicId].icon} Relic gained: ${RELICS[reward.relicId].name} — ${RELICS[reward.relicId].text}</div>` : '';
  show(`<div class="choice-screen">
    <h2>🏆 VICTORY!</h2>
    <div class="loot-line">Spoils: <span class="g">🪙 +${reward.gold} gold</span></div>
    ${relicLine}
    ${reward.choices.length ? `<div class="sub">Draft <b>one card</b> into your deck — or skip to keep it lean.</div>
    <div class="choice-cards">${reward.choices.map((id, i) => cardHtml({ id }, { index: i })).join('')}</div>
    <button class="ghost-btn" id="btn-skip">Skip — keep the deck lean</button>`
      : '<button class="big-btn" id="btn-skip">CLAIM THE CROWN 👑</button>'}
  </div>`);
  $$('.choice-cards .card').forEach((el) => {
    el.onclick = () => {
      const id = reward.choices[Number(el.dataset.card)];
      run.deck.push({ id, up: false });
      toast(`🂠 ${CARDS[id].name} added to your deck (${run.deck.length} cards).`);
      sfx.power(); afterReward();
    };
  });
  $('#btn-skip').onclick = afterReward;
}

function afterReward() {
  if (reward.after === 'win') {
    run.over = true; run.won = true; sfx.win(); showEnd();
  } else showMap();
}

function showRest() {
  screen = 'rest';
  const heal = Math.floor(run.maxHp * 0.3);
  show(`<div class="choice-screen">
    <h2>🏕️ REST SITE</h2>
    <div class="sub">A quiet alcove above the coals. HP ${Math.max(0, run.hp)}/${run.maxHp} · Deck ${run.deck.length} cards.</div>
    <div class="option-row">
      <div class="panel option-card" id="opt-heal"><div class="oicon">🍲</div>
        <h3>Rest</h3><p>Heal <b>${heal} HP</b> (30% of max).</p></div>
      <div class="panel option-card" id="opt-upgrade"><div class="oicon">🔨</div>
        <h3>Forge</h3><p>Upgrade a card in your deck — bigger numbers, same cost.</p></div>
    </div>
  </div>`);
  $('#opt-heal').onclick = () => {
    run.hp = Math.min(run.maxHp, run.hp + heal); sfx.heal();
    toast(`🍲 Healed ${heal} HP.`); showMap();
  };
  $('#opt-upgrade').onclick = () => showPickCard('🔨 FORGE — CHOOSE A CARD TO UPGRADE',
    run.deck.map((e, i) => ({ entry: e, i })).filter((x) => !x.entry.up),
    (i) => { run.deck[i].up = true; sfx.power(); toast(`🔨 ${CARDS[run.deck[i].id].name}+ forged!`); showMap(); });
}

function showPickCard(title, items, onPick) {
  screen = 'pick';
  show(`<div class="choice-screen" style="justify-content:flex-start;padding-top:26px">
    <h2 style="font-size:30px">${title}</h2>
    <div class="deck-grid" style="max-height:520px">${items.map((x) =>
      cardHtml(x.entry, { index: x.i })).join('') || '<div class="sub">Nothing to pick.</div>'}</div>
  </div>`);
  $$('.deck-grid .card').forEach((el) => { el.onclick = () => onPick(Number(el.dataset.card)); });
}

function priceFor(id) {
  const r = CARDS[id].rarity;
  return r === 'rare' ? randInt(run.rng, 130, 160) : r === 'uncommon' ? randInt(run.rng, 75, 100) : randInt(run.rng, 45, 65);
}

function showShop() {
  screen = 'shop';
  if (!shop || shop.nodeId !== run.nodeId) {
    const missing = Object.keys(RELICS).filter((id) => !hasRelic(run, id));
    shop = {
      nodeId: run.nodeId, removed: false,
      cards: rewardPool(run.rng, 3).map((id) => ({ id, price: priceFor(id), sold: false })),
      relicId: missing.length ? missing[randInt(run.rng, 0, missing.length - 1)] : null,
      relicPrice: randInt(run.rng, 140, 180),
    };
  }
  const cardEls = shop.cards.map((c, i) => cardHtml({ id: c.id }, {
    index: i, price: c.sold ? 'SOLD' : c.price,
    cls: c.sold || run.gold < c.price ? 'cant' : '',
  })).join('');
  show(`<div class="choice-screen">
    <h2>🛒 THE SOOT MERCHANT</h2>
    <div class="sub">“Cards for coin, smith. You have <b>🪙 ${run.gold}</b>.”</div>
    <div class="choice-cards">${cardEls}</div>
    <div class="option-row">
      ${shop.relicId ? `<div class="panel option-card" id="opt-relic" style="width:260px;padding:16px">
        <div class="oicon" style="font-size:40px">${RELICS[shop.relicId].icon}</div>
        <h3 style="font-size:19px">${RELICS[shop.relicId].name}</h3>
        <p>${RELICS[shop.relicId].text}<br><b>🪙 ${shop.relicPrice}</b></p></div>` : ''}
      <div class="panel option-card" id="opt-remove" style="width:260px;padding:16px">
        <div class="oicon" style="font-size:40px">✂️</div>
        <h3 style="font-size:19px">Card Removal</h3>
        <p>${shop.removed ? 'Already used here.' : `Thin your deck for <b>🪙 ${SHOP_REMOVE_COST}</b>.`}</p></div>
    </div>
    <button class="big-btn" id="btn-leave">LEAVE SHOP ▸</button>
  </div>`);
  $$('.choice-cards .card').forEach((el) => {
    el.onclick = () => {
      const c = shop.cards[Number(el.dataset.card)];
      if (c.sold) return;
      if (run.gold < c.price) { toast('Not enough gold.'); return; }
      run.gold -= c.price; c.sold = true;
      run.deck.push({ id: c.id, up: false });
      sfx.gold(); toast(`🂠 Bought ${CARDS[c.id].name}.`); showShop();
    };
  });
  const relicEl = $('#opt-relic');
  if (relicEl) relicEl.onclick = () => {
    if (run.gold < shop.relicPrice) { toast('Not enough gold.'); return; }
    run.gold -= shop.relicPrice;
    run.relics.push(shop.relicId);
    if (shop.relicId === 'emberHeart') { run.maxHp += 12; run.hp += 12; }
    toast(`${RELICS[shop.relicId].icon} ${RELICS[shop.relicId].name} acquired!`);
    shop.relicId = null; sfx.power(); showShop();
  };
  $('#opt-remove').onclick = () => {
    if (shop.removed) return;
    if (run.gold < SHOP_REMOVE_COST) { toast('Not enough gold.'); return; }
    showPickCard('✂️ REMOVE A CARD FROM YOUR DECK',
      run.deck.map((e, i) => ({ entry: e, i })),
      (i) => {
        run.gold -= SHOP_REMOVE_COST; shop.removed = true;
        const [gone] = run.deck.splice(i, 1);
        toast(`✂️ Removed ${CARDS[gone.id].name}. Deck: ${run.deck.length} cards.`);
        sfx.click(); showShop();
      });
  };
  $('#btn-leave').onclick = () => { shop = null; showMap(); };
}

function showTreasure() {
  screen = 'treasure';
  const gold = randInt(run.rng, 45, 80);
  const relicId = gainRelic(run, run.rng, RELICS);
  run.gold += gold; run.stats.goldEarned += gold;
  show(`<div class="choice-screen">
    <h2>🎁 TREASURE CACHE</h2>
    <div style="font-size:96px">🧰</div>
    <div class="loot-line">Found <span class="g">🪙 +${gold} gold</span></div>
    ${relicId ? `<div class="relic-banner">${RELICS[relicId].icon} Relic: ${RELICS[relicId].name} — ${RELICS[relicId].text}</div>` : ''}
    <button class="big-btn" id="btn-onward">ONWARD ▸</button>
  </div>`);
  sfx.gold();
  $('#btn-onward').onclick = showMap;
}

function showEvent() {
  screen = 'event';
  show(`<div class="choice-screen">
    <h2>❓ THE EMBER SHRINE</h2>
    <div style="font-size:84px">⛩️</div>
    <div class="sub">A shrine of banked coals hums with old bargains. Offer blood, or offer coin?</div>
    <div class="option-row">
      <div class="panel option-card" id="ev-blood"><div class="oicon">🩸</div>
        <h3>Offer Blood</h3><p>Lose <b>8 HP</b>. Gain a random <b>relic</b>.</p></div>
      <div class="panel option-card" id="ev-coin"><div class="oicon">🪙</div>
        <h3>Offer Coin</h3><p>Pay <b>40 gold</b>. Upgrade <b>two</b> random cards.</p></div>
      <div class="panel option-card" id="ev-leave"><div class="oicon">🚶</div>
        <h3>Walk Away</h3><p>Some bargains are traps. Leave untouched.</p></div>
    </div>
  </div>`);
  $('#ev-blood').onclick = () => {
    run.hp -= 8;
    const id = gainRelic(run, run.rng, RELICS);
    toast(id ? `${RELICS[id].icon} ${RELICS[id].name} — ${RELICS[id].text}` : 'The shrine takes your blood and gives nothing new.');
    sfx.burn();
    if (run.hp <= 0) { run.over = true; showEnd(); } else showMap();
  };
  $('#ev-coin').onclick = () => {
    if (run.gold < 40) { toast('Not enough gold.'); return; }
    run.gold -= 40;
    const plain = run.deck.filter((e) => !e.up);
    for (let i = 0; i < 2 && plain.length; i++) {
      plain.splice(randInt(run.rng, 0, plain.length - 1), 1)[0].up = true;
    }
    toast('🔨 The coals forge two of your cards brighter.');
    sfx.power(); showMap();
  };
  $('#ev-leave').onclick = showMap;
}

function showEnd() {
  screen = 'end';
  const s = run.stats;
  show(`<div class="end-screen ${run.won ? 'win' : 'lose'}">
    <div class="big-icon">${run.won ? '👑' : '💀'}</div>
    <h2>${run.won ? 'THE WARDEN FALLS!' : 'THE COALS CLAIM YOU'}</h2>
    <div class="subtitle">${run.won
      ? 'The Ashen Court cools. Your lantern burns on, smith.'
      : `You fell on floor ${Math.max(1, run.floor + 1)} of 9. The deck remembers.`}</div>
    ${relicChips(run)}
    <div class="stat-grid">
      <div class="panel stat-box"><b>${runScore(run)}</b><span>SCORE</span></div>
      <div class="panel stat-box"><b>${s.rooms}</b><span>ROOMS</span></div>
      <div class="panel stat-box"><b>${s.kills}</b><span>KILLS</span></div>
      <div class="panel stat-box"><b>${run.deck.length}</b><span>DECK SIZE</span></div>
      <div class="panel stat-box"><b>${s.cardsPlayed}</b><span>CARDS PLAYED</span></div>
    </div>
    <div class="menu-row">
      <button class="big-btn" id="btn-again">↻ &nbsp;NEW DESCENT</button>
      <button class="ghost-btn" id="btn-menu">Menu</button>
    </div>
    <div class="seed-note">Run seed ${run.seed}</div>
  </div>`);
  $('#btn-again').onclick = () => startRun(randInt(Math.random, 1, 999999));
  $('#btn-menu').onclick = () => { run = null; showMenu(); };
}

/* ---------------- screenshot staging (?shot=…) ---------------- */
function stageShot(name, seed) {
  run = newRun(seed);
  if (name === 'map') {
    // Mid-run route: three floors cleared, standing before a choice.
    for (let f = 0; f < 3; f++) run.map[f][1].done = true;
    const cur = run.map[2][1];
    run.nodeId = cur.id; run.floor = 2; run.hp = 54; run.gold = 137;
    run.relics = ['warDrum', 'luckyCoin'];
    run.deck.push({ id: 'emberToss', up: false }, { id: 'sweep', up: true }, { id: 'warChant', up: false });
    showMap();
    return;
  }
  if (name === 'reward') {
    run.hp = 47; run.gold = 203; run.floor = 4; run.relics = ['emberHeart'];
    run.deck.push({ id: 'flurry', up: false }, { id: 'guardUp', up: true });
    reward = { gold: 58, relicId: 'whetstone', after: 'map', choices: ['inferno', 'warChant', 'executioner'] };
    showReward();
    return;
  }
  // cover + boss: live combat with intents, hand, energy and a selected card.
  const boss = name === 'boss';
  run.floor = boss ? 8 : 3;
  run.hp = boss ? 58 : 61; run.gold = boss ? 214 : 96;
  run.relics = boss ? ['warDrum', 'emberHeart', 'lantern'] : ['warDrum'];
  run.deck.push({ id: 'emberToss', up: true }, { id: 'sweep', up: false }, { id: 'inferno', up: false });
  combat = startCombat(run, boss ? 'boss' : 'battle', run.floor);
  if (!boss && combat.enemies.length < 2) {
    combat = startCombat(run, 'elite', run.floor);
  }
  beginPlayerTurn(run, combat);
  combat.hand = [
    { id: 'kindle', up: true }, { id: 'heavyChop', up: false }, { id: 'defend', up: false },
    { id: 'sweep', up: false }, { id: 'stoke', up: false },
  ];
  combat.energy = 2; combat.block = 8; combat.turn = boss ? 4 : 2;
  combat.enemies[0].burn = 3;
  if (boss) combat.enemies[0].intent = { kind: 'attack', dmg: 20 };
  if (combat.enemies[1]) combat.enemies[1].vuln = 2;
  combat.log = boss
    ? 'The Ashen Warden telegraphs a crushing blow — block, burn, or finish it?'
    : 'Read the intents: one strikes, one buffs. Kindle+ is ready — pick a target!';
  screen = 'combat'; selected = 0;
  renderCombat();
}

/* ---------------- input, ambience, boot ---------------- */
document.addEventListener('keydown', (ev) => {
  if (ev.key === 'Escape') {
    if (overlayMode) closeOverlay();
    else if (selected >= 0) { selected = -1; renderCombat(); }
    return;
  }
  if (overlayMode) return;
  const k = ev.key.toLowerCase();
  if (k === 'm') { toggleMute(); syncTopbar(); return; }
  if (k === 'd') { showDeckOverlay(); return; }
  if (ev.key === 'Tab') { ev.preventDefault(); showMapOverlay(); return; }
  if (k === '?') { showHelp(); return; }
  if (screen !== 'combat' || !combat || combat.busy) return;
  if (/^[1-9]$/.test(k)) {
    const i = Number(k) - 1;
    const el = $$('.hand .card')[i];
    if (el) clickCard(i, el);
  } else if (k === 'e' || ev.key === 'Enter' || ev.key === ' ') {
    ev.preventDefault(); endTurn();
  }
});

$('#btn-deck').onclick = showDeckOverlay;
$('#btn-map').onclick = () => { if (screen !== 'map') showMapOverlay(); };
$('#btn-sound').onclick = () => { toggleMute(); syncTopbar(); };
$('#btn-help').onclick = showHelp;

function fitStage() {
  const scale = Math.min(window.innerWidth / 1280, window.innerHeight / 720, 1.25);
  $('#stage').style.transform = `scale(${scale})`;
}
window.addEventListener('resize', fitStage);
fitStage();

// Drifting embers behind everything.
(function embers() {
  const canvas = $('#embers'); const ctx = canvas.getContext('2d');
  let W; let H;
  const resize = () => { W = canvas.width = window.innerWidth; H = canvas.height = window.innerHeight; };
  resize(); window.addEventListener('resize', resize);
  const motes = Array.from({ length: 90 }, () => ({
    x: Math.random(), y: Math.random(), r: 0.8 + Math.random() * 2.4,
    vy: 0.0004 + Math.random() * 0.0011, vx: (Math.random() - 0.5) * 0.0004,
    hue: 18 + Math.random() * 26, a: 0.25 + Math.random() * 0.6,
  }));
  (function frame() {
    ctx.clearRect(0, 0, W, H);
    for (const m of motes) {
      m.y -= m.vy; m.x += m.vx + Math.sin((m.y + m.r) * 22) * 0.0002;
      if (m.y < -0.02) { m.y = 1.02; m.x = Math.random(); }
      ctx.beginPath();
      ctx.arc(m.x * W, m.y * H, m.r, 0, Math.PI * 2);
      ctx.fillStyle = `hsla(${m.hue},95%,60%,${m.a})`;
      ctx.shadowColor = 'rgba(255,122,47,.9)'; ctx.shadowBlur = 9;
      ctx.fill(); ctx.shadowBlur = 0;
    }
    requestAnimationFrame(frame);
  })();
})();

const shot = params.get('shot');
if (shot) stageShot(shot, Number(params.get('seed') || 7));
else showMenu();
syncTopbar();
