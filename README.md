# HOTLINE NC

A brutal top-down neon action game in the browser, all pixel art (sprites, gore, light, fonts and UI). New Cascadia, 2089: you get the call and gear up at the ripperdoc, then clear the floor. One hit kills, and so does every one of yours.
Optimized for **iPad** (landscape, touch). Also playable on desktop with mouse and keyboard.

**Play:** open `index.html` (or host via GitHub Pages). No build step, no dependencies.

## Flow
1. **Title** → **Ripperdoc**: choose 1 of 3 starting weapons and install cyberware (system load max. 9).
2. **Floor 1** (lobby, bar, offices): 9 enemies. Clear it, then **take the stairs up**.
3. **Floor 2** (penthouse): 10 enemies. Clear it, **head back down** — floor 1 still looks the way you left it — and **get to the car**.
4. **Results**: points, combo, time, flexibility, cyberware kills → grade A+ to F.
Die → retry only the floor you are on, from the moment you entered it.

## Takedowns
Knock someone down (fists, thrown weapon, door slam, dash) and attack while standing over them: you pin them to the floor.
**Bare fists: keep tapping** — every tap is one punch, the face caves in until they stop moving (5 punches, 7 for mercs). Other enemies can still get you while you're busy.
Katana: one plunge. Pipe: two overhead swings. Loaded gun: one shot. Empty gun: three butt strikes. Scythe Arms: two stabs. Hydraulic Fists: one slam.

## Weapons
| Weapon | |
|---|---|
| Mono-Katana | Melee, instant kill, cuts through groups (bisect/decapitate) |
| Viper Smart Pistol | 12 rounds, light homing, loud |
| Breaker Shotgun | 6 shells, spread, shreds bodies, very loud |
Enemies drop pipes, pistols and SMGs. Anything can be picked up or thrown.

## Cyberware
| Slot | Implant | Effect |
|---|---|---|
| Nervous | Chrono Core (4) | Active: world at 20 % speed for 3.5 s, you at full speed |
| Nervous | Reflex Booster (2) | Active: invulnerable dash that knocks enemies down |
| Arms | Scythe Arms (3) | Unarmed attacks slice; leap attack up to 90 px |
| Arms | Hydraulic Fists (3) | Punches smash bodies into walls, door slams kill, one-hit executions |
| Optics | Ghost Optics (2) | Sight cones, off-screen markers, stronger homing |
| Skin | Dermal Plating (2) | Survive one lethal hit per floor |

## Controls
**iPad:** left thumb = move stick, right thumb = aim stick (push to the edge = attack, tap = strike).
Buttons: ATTACK (becomes EXECUTE over downed enemies), GRAB/THROW, IMPLANT, restart, pause.
**Desktop:** WASD move · mouse aim · LMB attack · RMB grab/throw · SPACE implant · E execute · R restart · ESC pause.

## Files
| File | Contents |
|---|---|
| `index.html`, `style.css` | Screens, HUD, touch controls |
| `pixel.js` | Palette, pixel primitives, 3x5 bitmap font, all sprites and animation frames drawn in code |
| `audio.js` | All sounds and the synthwave loop, generated with Web Audio |
| `input.js` | Keyboard/mouse and touch twin sticks |
| `level.js` | ASCII floor maps (2 floors), furniture, stairs, collision, line of sight, A*, baked floor and dithered light |
| `gore.js` | Blood decals, gibs, corpses, fountains, footprints |
| `weapons.js`, `cyberware.js` | Weapon data, implants and their effects |
| `entities.js` | Player, enemy AI, doors, bullets, executions |
| `ui.js`, `game.js` | Menus, HUD, main loop, camera, scoring |
