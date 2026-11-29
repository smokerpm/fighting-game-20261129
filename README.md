# Ember & Tide — Duel of Two Fists

[![make.fun · best-two-player-fighting-game-20261129-1200](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/smokerpm/fighting-game-20261129/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/smokerpm/fighting-game-20261129/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)

A complete, original two-player fighting game that runs offline in a desktop
browser from its own files. **Raka, the Ember Fist**, meets **Nara, the Tide
Guard**, on a wooden pier over the sea at dusk. Best of three rounds, 60
seconds a round.

## Controls

| | Move | Jump | Block | Light | Heavy |
|---|------|------|-------|-------|-------|
| **Player 1 (Raka)** | A / D | W | S | F | G |
| **Player 2 (Nara)** | ← / → | ↑ | ↓ | , | . |

**Enter** starts the match and each round. **R** restarts the round in
progress. **P** pauses.

## The fight

- Two distinct fighters: Raka is quicker with a fast jab and a rising
  uppercut; Nara reaches further with a long kick and a sweeping heavy.
- Light attacks are fast and short; heavy attacks are slower, longer and hit
  much harder, with knockback.
- Blocking (hold S / ↓) cuts a hit to chip damage and stops the knockback,
  but only while standing and facing your opponent.
- Hits freeze the action for a beat (hitstop), throw sparks, shake the
  screen and leave the loser reeling. A KO drops into slow motion before the
  winner takes their pose.
- Health bars with a delayed "ghost" bar, a 60-second round timer, round-win
  pips, and synthesized sound effects (no audio files).

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

No build step, no network request: `game/index.html` and its ES modules are
all the game needs.

## Layout

- `game/index.html` — the page and canvas
- `game/src/config.js` — tuning numbers, palette, controls, fighter data
- `game/src/random.js` — seeded random for deterministic scenes
- `game/src/input.js` — keyboard state and edge-triggered actions
- `game/src/fighter.js` — fighter state machine (idle, walk, jump, attack, block, hit, KO, win)
- `game/src/world.js` — match rules, physics, hit resolution, timer, rounds
- `game/src/render.js` — the dusk pier, vector fighters, HUD, sparks, banners
- `game/src/audio.js` — synthesized WebAudio sound effects
- `game/src/shots.js` — the staged screenshot scenes (`?shot=start|play|clash|end`)
- `game/src/main.js` — boot and the fixed-step loop
- `main.ts` — hands the game in: copies `game/` and `screenshots/` to
  `/output` and writes `/output/dossier.json`
- `screenshots/` — real renders of the game's own code (first by name is the cover)

## Entry

Built for the make.fun bounty
[Make the best two-player fighting game](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200)
($100, 50 places). Licensed MIT.
