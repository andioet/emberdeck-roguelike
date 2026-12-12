// All DOM rendering: cards, fighters with intents, the room map, reward and
// shop choices. Pure string builders plus tiny DOM helpers; main.js owns state.
import { RELICS, cardText, statsFor } from './cards.js';
import { intentLabel } from './enemies.js';
import { ROOM_META, reachableNodes } from './state.js';

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

export function cardHtml(entry, opts = {}) {
  const s = statsFor(entry);
  const cls = ['card', s.type, s.rarity, s.up ? 'upgraded' : '', opts.cls || ''].join(' ');
  const key = opts.key ? `<span class="key">${opts.key}</span>` : '';
  const price = opts.price !== undefined ? `<span class="price">🪙 ${opts.price}</span>` : '';
  return `<div class="${cls}" data-card="${opts.index ?? ''}" role="button" tabindex="0"
    aria-label="${s.name}, cost ${s.cost}">
    <span class="cost">${s.cost}</span>
    <div class="cname">${s.name}</div>
    <div class="art">${s.art}</div>
    <div class="ctype">${s.type} · ${s.rarity}</div>
    <div class="ctext">${cardText(s)}</div>${key}${price}</div>`;
}

function statusChips(f, isPlayer) {
  const chips = [];
  if (f.burn > 0) chips.push(`<span class="status burn">🔥 Burn ${f.burn}</span>`);
  if (f.weak > 0) chips.push(`<span class="status weak">🕸️ Weak ${f.weak}</span>`);
  if (f.vuln > 0) chips.push(`<span class="status vuln">💔 Vuln ${f.vuln}</span>`);
  if (f.str > 0) chips.push(`<span class="status str">💪 Str ${f.str}</span>`);
  if (isPlayer && f.thorns > 0) chips.push(`<span class="status thorns">🌵 Thorns ${f.thorns}</span>`);
  if (isPlayer && f.regen > 0) chips.push(`<span class="status regen">🌿 Regen ${f.regen}</span>`);
  return chips.join('');
}

export function fighterHtml(run, combat, enemy, targetable) {
  const intent = intentLabel(enemy);
  const pct = Math.max(0, (enemy.hp / enemy.maxHp) * 100);
  return `<div class="fighter enemy ${enemy.dead ? 'dead' : ''} ${targetable ? 'targetable' : ''}"
      data-enemy="${combat.enemies.indexOf(enemy)}">
    <div><span class="intent">${intent.icon} ${intent.text} <small>${intent.sub}</small></span></div>
    <div class="sprite">${enemy.art}</div><div class="shadow"></div>
    <div class="fname">${enemy.name}${enemy.elite ? ' 💀' : ''}</div>
    <div class="fbar"><i style="width:${pct}%"></i><span>${enemy.hp} / ${enemy.maxHp}</span></div>
    ${enemy.block > 0 ? `<span class="block-badge">🛡️ ${enemy.block}</span>` : ''}
    <div class="status-row">${statusChips(enemy, false)}</div>
  </div>`;
}

export function playerHtml(run, combat) {
  const pct = Math.max(0, (run.hp / run.maxHp) * 100);
  return `<div class="fighter player" id="player-fighter">
    <div><span class="intent" style="border-color:var(--teal)">🧑‍🏭 YOU <small>LANTERN-SMITH</small></span></div>
    <div class="sprite">🧑‍🏭</div><div class="shadow"></div>
    <div class="fname">Lantern-Smith</div>
    <div class="fbar"><i style="width:${pct}%"></i><span>${Math.max(0, run.hp)} / ${run.maxHp}</span></div>
    ${combat.block > 0 ? `<span class="block-badge">🛡️ ${combat.block} Block</span>` : ''}
    <div class="status-row">${statusChips(combat, true)}</div>
  </div>`;
}

export function topbarHtml(run) {
  const pct = Math.max(0, (run.hp / run.maxHp) * 100);
  const floor = run.floor < 0 ? '—' : run.floor >= 8 ? 'BOSS' : `${run.floor + 1} / 9`;
  return `<span class="hp">❤️ <b>${Math.max(0, run.hp)}/${run.maxHp}</b>
      <span class="hpbar"><i style="width:${pct}%"></i></span></span>
    <span class="gold">🪙 <b>${run.gold}</b></span>
    <span>🗺 Floor <b>${floor}</b></span>
    <span>🂠 Deck <b>${run.deck.length}</b></span>
    <span>${run.relics.map((id) => `<span title="${RELICS[id].name}: ${RELICS[id].text}">${RELICS[id].icon}</span>`).join(' ')}</span>`;
}

export function mapHtml(run, interactive) {
  const W = 980; const H = 496;
  const reachable = interactive ? reachableNodes(run).map((n) => n.id) : [];
  let lines = '';
  for (const row of run.map) for (const n of row) {
    for (const nextId of n.next) {
      const m = run.map.flat().find((x) => x.id === nextId);
      const hot = n.id === run.nodeId || (run.nodeId === null && n.floor === 0);
      lines += `<line x1="${n.x * W}" y1="${n.y * H}" x2="${m.x * W}" y2="${m.y * H}"
        stroke="${hot && reachable.includes(m.id) ? '#f2a541' : '#5a3d24'}"
        stroke-width="${hot && reachable.includes(m.id) ? 4 : 2.5}" stroke-dasharray="7 6"/>`;
    }
  }
  let nodes = '';
  for (const row of run.map) for (const n of row) {
    const cls = ['map-node', n.kind, n.done ? 'done' : '',
      n.id === run.nodeId ? 'current' : '', reachable.includes(n.id) ? 'reachable' : ''].join(' ');
    nodes += `<div class="${cls}" data-node="${n.id}" title="${ROOM_META[n.kind].label}"
      style="left:${n.x * W}px;top:${n.y * H}px">${n.done ? '✓' : ROOM_META[n.kind].icon}</div>`;
  }
  const legend = Object.values(ROOM_META).map((m) => `<span>${m.icon} ${m.label}</span>`).join('');
  return `<div class="map-screen">
    <div class="map-title">🗺 THE DESCENT</div>
    <div class="map-sub">${interactive
      ? 'Choose your next room — glowing rooms are reachable. The crown at the top ends the run.'
      : 'Your route so far. The crown at the top is the Ashen Warden.'}</div>
    <div class="map-wrap"><svg width="${W}" height="${H}">${lines}</svg>${nodes}</div>
    <div class="map-legend">${legend}</div></div>`;
}

export function relicChips(run) {
  if (!run.relics.length) return '';
  return `<div class="relic-row">${run.relics.map((id) =>
    `<span class="relic-chip">${RELICS[id].icon} ${RELICS[id].name}</span>`).join('')}</div>`;
}

// Floating combat text anchored to a fighter element.
export function floatText(anchorEl, text, cls = '') {
  const layer = $('#fx-layer'); const stage = $('#stage');
  if (!anchorEl || !layer) return;
  const a = anchorEl.getBoundingClientRect(); const s = stage.getBoundingClientRect();
  const scale = s.width / 1280;
  const el = document.createElement('div');
  el.className = `dmg ${cls}`;
  el.textContent = text;
  el.style.left = `${(a.left - s.left + a.width / 2) / scale + (Math.random() * 44 - 22)}px`;
  el.style.top = `${(a.top - s.top + 46) / scale}px`;
  layer.appendChild(el);
  setTimeout(() => el.remove(), 1050);
}
