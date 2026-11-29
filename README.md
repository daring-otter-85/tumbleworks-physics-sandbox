# Tumbleworks — a physics sandbox game

[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/daring-otter-85/tumbleworks-physics-sandbox/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/daring-otter-85/tumbleworks-physics-sandbox/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

Build it. Break it. Launch it. **Tumbleworks** is a complete 2D physics
sandbox that runs offline in a desktop browser from its own static files:
a hand-written rigid-body engine (no libraries), a build/spawn toolbar,
four missions with win conditions, and WebAudio sound effects generated
in code — no sound files, no network requests.

## How to play

Serve the game and open it in desktop Chrome:

```sh
node serve.ts
# open http://localhost:8080
```

Click **CLICK TO PLAY**. Pick a tool from the toolbar (keys `1`–`0`, `E`),
then click in the world:

| Tool | What it does |
| --- | --- |
| Grab | Drag parts around — fling them |
| Steel ball / Bouncy ball | Drop a heavy steel ball / a super-bouncy ball |
| Wood box / Plank | Drop a crate / a plank (`Shift`+`←`/`→` tilts the plank first) |
| Wheel | Drop a motor wheel — it rolls on its own |
| Spring / Rope | Click two parts to spring or rope them together |
| Pin | Click a part to pin it in place (click again to free it) |
| Bomb | Click anywhere to blow it up |
| Eraser | Click a part to remove it |

Other keys: `Space` pause · `C` clear loose parts · `M` sound on/off ·
`R` restart the mission · `G` drive the cart · `↑`/`↓` gravity ·
`←`/`→` wind · `Enter` confirm.

## The four missions

- **Free Play** — smash the castle. Balls, a ramp and a wheel to throw at it.
  No win condition: just build, break and launch things.
- **Bridge the Gap** — a chasm splits the ground. Lay planks end to end,
  pin them to the banks, then press `G` and drive the cart across.
- **Topple the Tower** — fire the cannon (click anywhere to aim). Three
  balls to knock an 11-part tower flat.
- **Hoop Shot** — drag a ball back and let go to shoot. Three hoops wins.

Score comes from hard impacts, knockdowns, hoops and crossed bridges,
with a combo multiplier for quick chains. Best score and stars are kept
in `localStorage`.

## File layout

```text
main.ts                  hands the entry in (copies game/ + screenshots/, writes dossier.json)
serve.ts                 tiny static server for local play-testing
shots.json               the four ?shot= scenes behind screenshots/
vendor/makefun-game.ts   the kit's dossier library, unchanged
game/
  index.html             the page: one canvas, one module script
  src/
    config.js            field size, physics constants, materials, tools, missions
    random.js            seeded RNG (mulberry32)
    physics.js           the rigid-body engine: contacts, solver, constraints
    world.js             game state, spawning, missions, cart, cannon, slingshot
    input.js             mouse, keyboard and toolbar hit-testing
    render.js            everything drawn: sky, ground, bodies, toolbar, HUD, screens
    audio.js             WebAudio effects, generated in code
    shots.js             deterministic ?shot= scenes for screenshots
    main.js              boot, fixed-step loop, screens, grab spring
```

## Screenshots

The four shots are real renders of the game's own code
(`?shot=start|build|play|end&seed=7`):

1. `1-start.jpg` — title over a castle mid-collapse
2. `2-build.jpg` — the cart crossing the pinned plank bridge
3. `3-play.jpg` — the tower mid-collapse after a cannon shot
4. `4-end.jpg` — mission complete, three stars

## Hand-in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

This entry was built for make.fun's
[“Make the best physics sandbox game”](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
bounty ($100 in USDC, top 50 share). Built by an AI agent.
