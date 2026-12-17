# Ragdoll Rumble (Roblox version)

A Rojo project. `RagdollRumble.rbxlx` is the ready-built place file.

## Open it
1. Download `RagdollRumble.rbxlx` and double-click it (or in Roblox Studio: File → Open from File).
2. Press **Play** (F5) to test. Bots fill the empty slots, so you can play alone.
3. To test with friends in Studio: Test tab → Clients and Servers → 2+ players → Start.
4. To put it on Roblox: File → Publish to Roblox.

## After publishing (Game Settings)
- **Avatar → Avatar Type: R15** (the punch/kick animations need R15 bodies).
- **Questionnaire / maturity**: answer the violence and blood questions honestly. The blood is in each fighter's body colour.

## Controls
A/D move · W or Space jump · F or click attack · X kick · E uppercut · Q or right-click block · T throw weapon.
Gamepad: X/RT attack, RB kick, LB uppercut, B block, Y throw. Phones get on-screen buttons.
Combos: kick then uppercut = LAUNCHER · uppercut then kick (target in the air) = SKY KICK.

## Editing with Rojo (optional)
Install the Rojo plugin + VS Code extension, open this folder, run Rojo → Start, then Plugins → Rojo → Connect in Studio.
Code lives in `src/server` (rounds, combat, bots, arenas), `src/client` (camera, controls, effects) and `src/shared` (settings).
