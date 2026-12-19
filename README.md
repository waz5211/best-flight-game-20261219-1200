# best-flight-game-20261219-1200

[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/waz5211/best-flight-game-20261219-1200/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/waz5211/best-flight-game-20261219-1200/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)

# Aurora Post: Sky Courier

A complete little flight game in the browser: you fly the valley mail run in a
cream-and-teal prop plane over patchwork fields, a river, pine woods and farm
houses, with snow-capped mountains on the horizon.

## The route

1. **Take off** from the home strip — full throttle, rotate at 62 kt, climb out.
2. **Thread the three courier rings** (Pine Gate, River Gate, Mill Gate).
   Dead-centre passes build a combo multiplier.
3. **Drop the parcel** on Sunnybrook Farm — line up over the painted circle and
   press Space; closer to the centre scores more. You carry three parcels.
4. **Bring her home** — gear down, flaps set, under 95 kt, and grease the
   landing on the runway before the fuel runs dry.

Fuel burns with throttle, hard arrivals bend the hull, slow flight stalls,
and valley wind gusts push the wings around. The HUD shows altitude, speed,
heading and vertical speed, with a lit instrument panel (artificial horizon,
airspeed, altimeter, compass card, vertical-speed and fuel gauges, throttle
lever), a valley minimap, and a target bearing arrow. Chase and cockpit
cameras, generated engine/wind/chime audio, pause and restart are all included.

## Controls

| Key | Action |
| --- | --- |
| W / S | Throttle up / down |
| ↑ / ↓ | Pitch (Down pulls the nose up, flight-stick style) |
| A / D or ← / → | Bank and turn |
| Q / E | Rudder |
| Space | Drop parcel |
| F / G / B | Flaps / landing gear / brake |
| C | Chase / cockpit camera |
| P / R / M | Pause / restart / mute |
| Mouse (hold) | Steer |

## Run it

Serve the `game/` folder statically and open it in a browser, for example:

```sh
cd game
python3 -m http.server 8000
# then visit http://localhost:8000/
```

The game is fully offline: plain HTML, CSS and JavaScript modules, Canvas 2D,
no libraries, fonts or network requests. Screenshot poses used for the entry
images are built in as `?shot=cover`, `?shot=ring`, `?shot=approach` and
`?shot=cockpit`, each starting the real game mid-mission.

For the make.fun hand-in, `node main.ts` copies `game/` and `screenshots/`
into the output directory (`MAKEFUN_OUTPUT_DIR`, default `/output`) and writes
`dossier.json` there.

## Source layout

- `game/src/config.js` — tuning constants, palettes, helpers
- `game/src/world.js` — valley data (runway, rings, farm) and projection
- `game/src/aircraft.js` — chase plane, cockpit, parcel drawing
- `game/src/render.js` — sky, mountains, projected terrain, runway, rings
- `game/src/hud.js` — HUD readouts, minimap, instrument panel, screens
- `game/src/missions.js` — the four-stage courier route and landing judging
- `game/src/input.js` — keyboard/mouse controls
- `game/src/audio.js` — generated WebAudio engine, wind and chimes
- `game/src/main.js` — game state, flight model, main loop
