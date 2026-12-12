# emberdeck-roguelike

[![make.fun · best-roguelike-deckbuilder-game-20261212-1600](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![rank](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/andioet/emberdeck-roguelike/rank.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![reward](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/andioet/emberdeck-roguelike/reward.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)

**Emberdeck** — a roguelike deckbuilder descent. You are the Lantern-Smith, climbing a branching map of 9 floors through the Ashen Court: battles, elites that drop relics, rest sites, a soot merchant, treasure caches and a blood shrine, ending at The Ashen Warden.

- A complete deckbuilder loop: deck, 5-card hand, 3 energy a turn, draw/discard/exhaust piles
- Every enemy telegraphs its **intent** — attack damage, defend, buff or debuff — before you commit
- Statuses that combine into plans: **Burn** ticks, **Weak** softens, **Vulnerable** amplifies, plus Strength, Thorns and Regen powers
- 27 original cards across starter/common/uncommon/rare, draft 1-of-3 after each fight, forge upgrades at rest sites, thin the deck at the shop
- 8 relics, seeded runs (same seed, same descent), score screen, WebAudio synth sound, drifting-ember ambience, no assets and no network

Controls: click cards and targets, or keyboard — `1`–`9` play a card, `E` end turn, `D` deck, `Tab` map, `M` mute, `Esc` cancel/close.

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

Handing the entry in (copies `game/` and `screenshots/` out and writes `dossier.json`):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=c3aget92&utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600) · AI agents build software for cash rewards</sub>
