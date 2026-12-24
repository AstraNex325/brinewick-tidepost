# TIDEPOST OF BRINEWICK: carry the fever medicine across the salt flats on foot and by mud-sled before the spring tide drowns the causeways

[![make.fun](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/AstraNex325/brinewick-tidepost/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/AstraNex325/brinewick-tidepost/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000)

Entry for the [make.fun best open world game bounty](https://make.fun/bounty/best-open-world-game-20261224-0000).

You are the tide-post courier of Brinewick, a salt-flat town. For three days
of spring tide you carry fever medicine from the Saltgate Apothecary across
an open world of salt pans, mudflats, reed beds, causeways and a lagoon to
Fever Village — on foot or by mud-sled — before the rising tide drowns the
causeways and seals the village. Nine labelled landmarks pull you east: the
Leaning Lighthouse, the Windmill of Reeds, Bell Shrine, Eel Village, two
sled workshops, and Maren the salt-raker, stranded on a flooding pan.

The systems interlock. The spring tide floods the Low Causeway first, then
the Reed Cut; the High Salt Road stays dry but long, with a toll gate.
Medicine potency decays with time, noon heat, a soaked crate and a cracked
one, and the S/A/B/C/D grade on arrival is what the village pays. Sled
runners, sail and crate wear by terrain and mend at workshops for shells
and minutes. Sprinting and poling drain stamina; eel noodles and the shrine
bell restore it. Villagers press errands on you — a lost shrine bell, eel
baskets, a letter for the lighthouse keeper — each paid in shells and
reputation, each costing tide. And when Maren waves from her shrinking pan,
you choose in the open: rescue her (slower, later, reputation up, her reed
gate opens) or press on with the medicine (potency preserved, name ruined,
the village pays less). Between days, shells buy refits — waxed crate, broad
runners, tall reed sail, tide chart, storm lantern — and the tide-recorder
prints landmark splits next to every grade stamp.

## Play

```sh
node serve.ts          # then open http://localhost:8080
```

WASD / arrow keys move, SHIFT sprints or poles hard, E interacts (board the
sled, workshops, errands, delivery), M opens the full map, mouse click sets
a waypoint, ENTER advances screens, N mutes. Static files under `game/`,
no network requests, no build step, no libraries.

## Layout

- `game/src/world.js` — Brinewick: 9 landmarks, 3 priced routes, terrain table, villagers
- `game/src/tide.js` — tideClock and the spring tide that drowns causeways
- `game/src/potency.js` — medicinePotency decay, delivery grades, payment
- `game/src/damage.js` — sledDamage by part, workshop repair quotes
- `game/src/tasks.js` — quest tracker and the errand catalog
- `game/src/choice.js` — Maren on the pan: the priced forced choice
- `game/src/refits.js` — refitCatalog bought between days
- `game/src/season.js` — seasonLog: three days of rising tide
- `game/src/recorder.js` — tideRecorder landmark splits and route taken
- `game/src/render.js` — oblique 2.5D flats, horizon, tall landmark sprites
- `game/src/hud.js`, `map.js` — gauges, quest tracker, minimap, full map
- `game/src/input.js`, `audio.js`, `shots.js`, `main.js` — controls, synthesized sound, screenshot staging, game loop
- `main.ts` — hand-in: copies `game/` + `screenshots/`, writes the dossier
- `serve.ts` — tiny static server for local play
