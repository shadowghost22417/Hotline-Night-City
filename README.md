# HOTLINE NC

A brutal top-down neon action game in the browser, all pixel art (sprites, gore, light, fonts and UI). New Cascadia, 2089: you get the call and gear up at the ripperdoc, then clear the floor. One hit kills, and so does every one of yours.
Optimized for **iPad** (landscape, touch). Also playable on desktop with mouse and keyboard.

**Play:** open `index.html` (or host via GitHub Pages). No build step, no dependencies.

## Jobs & story
Three jobs, unlocked one after another: **Hotel Paradiso** (2 floors) · **Club Neon Vein** (2 floors, dance floor, drones, dogs) ·
**Kessler Biotech** (3 floors, cameras, turrets, netrunners, boss). Best score and grade per job are saved.
Before each job you get a holo-call in your apartment, short calls pop up in the corner during the job, and another call plays in the car afterwards.
Tap / click / Space advances the text, SKIP jumps ahead.
**Interrogations:** in the hotel and the club there's an informant (suit, "INTERROGATE"). He runs away, a shot or a hit only knocks him down, and a takedown starts the interrogation.
The informants talk about the Antagonist like a street legend.

**Boss: THE ANTAGONIST.** A full-borg giant cyborg in matte carbon with red seams and a visor slit. No organics left. Bullets, blades and knives bounce off his chrome. Abilities (faster when enraged):
- **Shoulder cannon:** 7-round burst, orange fan telegraph.
- **Charge:** red line, then a dash that knocks everything over.
- **Missiles:** 2 homing rockets.
- **Ground slam:** red ring, shockwave in close range.
- Calls in a drone after each takedown.

Knock him down (melee, door, dash, body throw, or 6 bullet hits) and finish him three times; only RED STORM and PING hacks work on him.

**Red Tempest Deck:** you get it from the Antagonist's chassis (8 RAM, 3 slots).
It comes with the pre-installed quickhack **RED STORM**: red lightning jumps from the target to every enemy standing close by (up to 8) and fries them.

**Style & Garage** (mission screen):
- Character: jacket, pants, hair/hood, visor colour.
- Ride: model (coupe / muscle / van), paint, underglow — shown in the cutscenes.

Saved locally.

**Cyberpsychosis:** too much chrome, not enough you. Each job has a psychosis level (lab = worst). You see phantom enemies that look real
(a hack on one finds *NO SIGNAL*; walk into it and it's gone), bodies that stand back up, hits that never happened, a lying HUD,
your own double, whispers, and calls from people who can't be calling anymore.

**Between the jobs (story walks):** after a job you're dropped somewhere: Kabuki night market (Ito's shop), the Static Lounge (Vex), home.
No fighting: walk in, the conversation starts by itself, then head back out.
At the Static Lounge the Antagonist comes through the window and kills Vex in front of you while your optics are hijacked and you can't move.

**Eddies & Ito's shop:** jobs pay eddies (score / 10). After the market walk, Ito sells implants and decks (SHOP on the job screen).
Immunoblockers can't be bought; the story decides when you get them.

**Breach protocol:** at terminals, pick codes alternating row / column; daemon 1 = cameras + turrets off, daemon 2 = ping all + full RAM, neither = alarm.

**Results:** grade ladder, payout and a fast-forward replay of your route with kill marks.
**Zoom** (pause menu): NORMAL / CLOSE / CLOSER. **Hacking through walls:** 70 px without line of sight, 250 px with it.

**New weapons** (lying around on the floors): Stun Baton (silent, drops even armoured enemies), Chainblade, Hammer Revolver (punches through 2 bodies and riot shields; also a starting weapon), Rail Rifle (charges, then goes through everything, including a wall), Bolt Caster (silent, pins bodies to the wall, pick the bolts back up), Smart SMG (bullets steer themselves).

**Weapon mods** (Ito's, MODS tab): silencer, extended mag, laser sight, smart-link chip, mono edge, balanced grip. They work on every matching weapon you pick up.

**Skill tree** (SKILLS on the job screen). Points come from job grades (F/D 1 · C/B 2 · A 3 · A+ 4) and story walks.
- **Gunslinger:** quickdraw, dual wield (GRAB a second pistol/revolver), ricochet, deadeye.
- **Brawler:** iron grip, human shield (GRAB an enemy who hasn't seen you, he takes the bullets, GRAB again to throw him), counter, bloodlust.
- **Netrunner:** extra RAM, wall reach, fast upload, daisy chain.

**Face:** in Style & Garage you choose skin, hair, eyes, chrome and ink for the face you show on calls (live preview).

**Psychosis outside combat:** every story walk has scripted episodes that fit the story. In combat, psychosis follows the job (`STORY.psy`).

**Rules:** an informant only talks once every fighter on the floor is dead. Turrets and cameras power down when that happens. Hacked turrets (FRIENDLY FIRE) get a green ring and laser.
Death screen: CHANGE LOADOUT needs a second tap and continues the floor you're on with the new gear.

**Music:** four procedural darksynth tracks, all generated in code: menu/story, fight, floor cleared and boss. The game switches between them on the beat. In pause, on the death screen and during interrogations the music is muffled. Psychosis bends it (detune, tape stops, stutters).

**Test mode** (pause menu or job screen):
- god mode
- skip floor
- phantoms on/off
- unlock all jobs
- sound test: force any track and turn up a psychosis slider

**Phantoms:** at most one per floor. Watch for the cyan flicker. They can't hurt you, not even in your head.

**Boss checkpoint:** every takedown on the Antagonist counts. Die after one and he's still down to two.

 Safari's fullscreen mode has system swipe gestures that interfere with the sticks, so the game doesn't use it on iPad.
For real fullscreen: Share → *Add to Home Screen*, then start from the icon.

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
| Whisper Pistol | 10 rounds, silenced — only enemies right next to you hear it |
| Breaker Shotgun | 6 shells, spread, shreds bodies, very loud |
| Throwing Knives (pickup) | 3 silent throws, one-hit kill |
| Frag / EMP Grenade (pickup) | 2 each, explode after 1 s. EMP kills drones, shuts down cameras/turrets, strips merc armor, stuns, blinds netrunners |
Enemies drop pipes, pistols and SMGs. Anything can be picked up or thrown. Unarmed enemies run for guns lying around.

## Stealth
Melee on an enemy who hasn't spotted you, from behind, is a **silent kill** (+300, SILENT). Bare fists snap the neck.
Whisper and knife kills on unaware enemies count too. Enemies who spot a body come to investigate; dogs bark and pull others in.

## Body throwing (Hydraulic Fists only)
Unarmed with Hydraulic Fists: GRAB picks up a knocked-down enemy or a corpse, THROW/ATTACK hurls it.
Flying bodies knock enemies down, smash through glass and splatter on walls.

## Cyberware
| Slot | Implant | Effect |
|---|---|---|
| Nervous | Chrono Core (4) | Active: world at 20 % speed for 3.5 s, you at full speed |
| Nervous | Reflex Booster (2) | Active: invulnerable dash that knocks enemies down |
| Arms | Scythe Arms (3) | Unarmed attacks slice; leap attack up to 90 px |
| Arms | Monowire (3) | Long glowing filament whip, wide arc, cuts several enemies |
| Arms | Hydraulic Fists (3) | Punches smash bodies into walls, door slams kill, one-hit executions |
| Optics | Ghost Optics (2) | Sight cones, off-screen markers, stronger homing |
| Skin | Dermal Plating (2) | Survive one lethal hit per floor |

## Cyberdeck & quickhacks
Install a deck at the ripperdoc (PARALINE · OVERCLOCK · BLACK ICE: RAM, upload speed, slots) and slot quickhacks into it.
Press **HACK** (Tab): the world crawls, everyone in range gets a frame. **Tap an enemy**, then tap a quickhack. The upload bar runs over their head; keep line of sight.
| Quickhack | RAM | Effect |
|---|---|---|
| Short Circuit | 3 | Cyberware overload, head pops (strips armor first) |
| Weapon Glitch | 2 | Gun explodes in their hand and knocks them down; melee weapons get dropped |
| Optics Reboot | 1 | Blind for 4 s |
| Berserk | 4 | Attacks their friends for 6 s; their kills count as yours |
| Ping | 1 | Everyone on the floor visible through walls for 6 s |
RAM refills by 1 every 3 s.

**Devices** can be hacked too (their actions need no slot, only RAM):
| Device | Hacks |
|---|---|
| Wall camera (sweeping cone, sees you → whole floor on alert) | Loop Feed |
| Wall turret | Friendly Fire (shoots enemies instead) · Shut Down |
| Terminal | Lockdown (seals the nearest door for 8 s) · Overload (loud flash, lures enemies) |
| Vending machine | Detonate (explosion kills anyone close, including you) |

## Enemies
Thug (pipe) · Ganger (pistol) · Merc (SMG, armor) · Cyber-dog · **Drone** (flies over furniture, dies to anything) ·
**Heavy** (riot shield blocks everything from the front — flank, slam a door, dash or use Hydraulic Fists) ·
**Netrunner** (keeps distance and uploads an intrusion: if the red bar fills, your implants and deck go offline for 5 s — hit them, break line of sight or blind them).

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
| `hacking.js` | Cyberdeck scan mode, tap targeting, uploads, quickhack effects, enemy intrusions |
| `story.js` | Holo-calls, apartment / car scenes, progress, eddies |
| `walk.js` | Story walks between jobs, Vex's murder, the ending |
| `psycho.js` | Cyberpsychosis: phantoms and hallucinations |
| `breach.js` | Breach protocol minigame |
| `skills.js` | Weapon mods and the skill tree |
| `devices.js` | Cameras, turrets, terminals, vending machines, explosions |
| `ui.js`, `game.js` | Menus, HUD, main loop, camera, scoring |
