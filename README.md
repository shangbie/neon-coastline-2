# Neon Coastline 2 — Night Flight

Sequel to Neon Coastline. Fly a moonlit neon coast at night: thread **12 glowing rings**,
grab **gold boost rings** for speed and big points, dodge **neon towers and hot-air balloons**
(3 hull), chain rings to raise your **combo multiplier** (up to ×8), then descend and
**land on the runway**. Speed, ring spacing and obstacle density increase as you progress; fuel and hull
turn the sortie into decisions.

## Run
node serve.ts
Then open http://localhost:8080. The game is plain static files under `game/`
(no build step, no library, no network request); `main.ts` hands the entry in
by copying `game/` and `screenshots/` to `/output` and writing `dossier.json`
with the vendored make.fun library (`MAKEFUN_OUTPUT_DIR=out node main.ts`
outside the grader).

## Controls
Chase view over a moonlit neon coast. Arrow keys / WASD bank, turn, climb and
descend; Shift / Ctrl (or mouse wheel) is the throttle; drag / touch steers.
Space pauses, M toggles sound, R restarts. Instruments show altitude, speed
and heading, with throttle and fuel bars — full power is fast but thirsty,
and gold rings boost and refuel. Fully offline, no external assets or APIs.

Built with AI assistance (Muse). MIT license.

[![make.fun](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)
![rank](https://make.fun/badge/best-flight-game-20261220-1200/shangbie/neon-coastline-2/rank.svg)
![reward](https://make.fun/badge/best-flight-game-20261220-1200/shangbie/neon-coastline-2/reward.svg)

Entry for [make.fun best flight game](https://make.fun/bounty/best-flight-game-20261220-1200).
