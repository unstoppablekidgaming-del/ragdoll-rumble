# Ragdoll Rumble (Roblox version)

The web game's own engine, ported to Luau: the same stick fighters, moves, 39 weapons and 48 maps (including the boss arena).
It plays on a flat side view like the web game, built from real 3D parts (spinning weapon pickups,
parachute crates, depth between near and far limbs). The server runs the fight; each player's own
fighter is predicted on their screen so it answers instantly.

`RagdollRumble.rbxlx` is the ready-built place file.

## 1. Open and test
1. In Roblox Studio: **File → Open from File →** `RagdollRumble.rbxlx`.
2. Press **Play** (F5). You start on the **main menu** with a bot fight running behind it.
   Press **QUICK JOIN** to jump into that fight, or **SOLO VS BOTS** / a mode button.
   In Studio, room buttons turn the test server itself into the room (teleports only work in the live game).
3. With friends in Studio: **Test → Clients and Servers →** 2 or more players → **Start**.

## 2. Publish
1. **File → Publish to Roblox** (new game).
2. **Game Settings → Security → Enable Studio Access to API Services: ON** (saving coins and unlocks needs it).
3. **Game Settings → Places → Max Players: 8.**
4. **Creator Hub → your game → Audience → Maturity & Compliance questionnaire.** Answer honestly:
   there is cartoon violence and blood. The blood is the fighter's own colour and bodies never come apart.

## 3. Turn on Robux purchases
The Robux tab hides any purchase whose ID is still `0`, so the game works before you do this.

1. Go to **create.roblox.com → Creations → your game → Monetization**.
2. **Passes → Create a Pass** three times, set a price for each, and put it **On Sale**:
   | Pass | Suggested price | What it gives |
   |---|---|---|
   | VIP | 199 | 2× coins, a gold ★ name, VIP-only hat, colours, outfit, shoes and trail |
   | All Finishers | 249 | every finisher |
   | All Colours | 149 | every colour |
   | **Season Pass** (new) | 99 | the premium season track: a reward on all 40 tiers (free players get 10) |
3. **Developer Products → Create** four coin packs: 25, 75, 200 and 450 Robux (500 / 1,800 / 6,000 / 15,000 coins).
   **New: donations.** Create six more developer products named "Donate 1", "Donate 10", "Donate 50",
   "Donate 100", "Donate 500" and "Donate 1000", priced 1, 10, 50, 100, 500 and 1000 Robux.
   Paste their IDs into the `DONATE` list in `Products.luau` (same order). Donors appear on the TOP DONORS board.
4. Copy each ID number (in the item's ⋯ menu: **Copy Asset ID**) into `src/shared/Products.luau`,
   in place of the `0` next to the matching item. Rebuild (or edit the ModuleScript
   `ReplicatedStorage → Shared → Products` straight in Studio) and **Publish** again.

Coin purchases are idempotent: each receipt is saved once, so a player is never charged twice for one grant.

## What keeps players coming back
- **Daily streak**: 50 → 400 coins, growing over 7 days in a row.
- **Daily and weekly challenges** with coin rewards.
- **Levels** from playing, with free rewards every 5 levels (Speed Lines trail, Crown, Shockwave, Galaxy, Samurai Armour, Galaxy Swirl).
- **Item Shop**: a new set every day (2 featured items on sale + 8 daily items), Fortnite-style.
- **Locker**: 61 hats, 71 outfits, 34 shoes, 73 colours (with animated ones), 23 trails, 6 finishers, with a try-on preview.
- **Season Pass**: Season 1 · Blood Moon, 40 tiers from normal play (33 season-only items).
- **Ranked**: the RANKED button finds or opens a ranked room. Rank points (RP) from kills, rounds and match wins;
  Bronze → Silver → Gold → Platinum → Diamond → Champion (three divisions each) → Legend. Gains are halved against bots only.
- **Leaderboards**: most wins, highest rank, top donors (all servers).
- **Leaderboard** stats (Wins, Kills), best win streak, and a saved global top-wins board.

## Controls
A/D move · W or Space jump (double jump, ledge grab, wall jump) · F / C / left click hit or shoot ·
G / Shift / right click block (well-timed blocks parry) · X / middle click kick · E uppercut · B / T throw weapon · S drop through.
Aim guns with the mouse. Gamepad: left stick move, right stick aim, A jump, X/RT hit, B/LT block, RB kick, LB uppercut, Y throw.
Phones get a thumbstick and buttons. **Tab or M** opens the shop.

## Automatic publishing (set up once)
Every push that changes `roblox/` builds the game with Rojo and publishes it straight to your live game
(`.github/workflows/roblox-publish.yml`). Until the three settings below exist, it only builds.

1. **Publish the game once by hand** from Studio (File → Publish to Roblox), so it exists.
2. **Find the two IDs:** create.roblox.com → Creations → your game → ⋯ → **Copy Universe ID**, then open the game's
   **Places** list → ⋯ on the start place → **Copy Place ID**.
3. **Make an API key:** create.roblox.com → **Open Cloud → API Keys → Create API Key**.
   Under Access Permissions add **universe-places**, pick your game, tick **write**.
   Under Security, set Accepted IP Addresses to `0.0.0.0/0` (GitHub's servers change address). Set an expiry if you like, then copy the key.
4. **Give them to GitHub:** github.com → this repo → **Settings → Secrets and variables → Actions**.
   - **Secrets** tab → New repository secret: `ROBLOX_API_KEY` = the key.
   - **Variables** tab → New repository variable: `ROBLOX_UNIVERSE_ID` = the Universe ID, and `ROBLOX_PLACE_ID` = the Place ID.
5. Test it: repo → **Actions → Publish Roblox game → Run workflow**. A green tick means the live game was updated.

Things to know:
- Each publish **replaces the place** with what is in this repo. Edits made only in Studio are overwritten, so put your
  product IDs in `src/shared/Products.luau` in the repo, not only in Studio.
  Game settings (name, icon, max players, passes, prices) live outside the place file and are kept.
- Player saves are never touched: they live in the DataStore.
- Servers that are already running keep the old version until they empty out. To move everyone over now:
  Creator Hub → your game → ⋯ → **Restart servers for updates**.
- Never paste the API key into chat or a file; it only goes in the GitHub secret.

The **web** game already updates on every push through GitHub Pages.

## Main menu, rooms and modes
Everything on the web game's menu is here:
- **SOLO VS BOTS**: your own private server with bots.
- **QUICK JOIN**: jump into the fight on the server you're on.
- **ONLINE ROOMS**: list of public rooms (refreshes every ~12 s); **CREATE PUBLIC ROOM** makes one.
- **PRIVATE ROOM**: a room only people with its **5-letter code** can join. **JOIN BY CODE** types one in.
- **CAGE FIGHT, TAG, BOSS FIGHT, SANDBOX**: start a room in that mode (or switch your room, if you're the host).
- **LOCKER, SHOP, CHALLENGES, SETTINGS, CONTROLS, WEAPONS, STAGES**.
- **Host settings** (in a room): mode, public/private, bots and bot level, health, win target, crate rate,
  skip stage, and turning single weapons and stages on or off.
- **Pause** (P key or the ❚❚ button): resume, skip stage (host), host settings, settings, controls, quit to menu, leave room.
- **Match winner screen**: first to the win target (7 on public servers, 5 in rooms) wins the match. Choose REMATCH or MENU.
- **BOSS FIGHT**: everyone teams up against The Warden (four attack phases: volley, sweeping beams, wall barrage, dash).
  Clearing a level brings it back stronger. Friendly fire is off.
- **SANDBOX**: training dummies, spawn any weapon or crate, time and gravity dials, next stage. No coins.

Rooms are reserved servers: codes and the public list are kept in MemoryStore. This needs
**Game Settings → Security → Enable Studio Access to API Services** for testing, and works by itself once published.

Not ported from the web game yet: the Titan power core and tick bombs.

## Kill cam, finishers, blood and sounds

- **Kill cam**: the shot or hit that decides a round is held back. Everyone's screen rides the bullet (or fist or blade) along its real path into the victim, with letterbox bars and a KILL CAM label. Then the hit lands.
- **Finishers**: after the last kill, the winner walks up and plays a gory close-up finisher. There are six, and they're exactly the same as the web game's:
  - Spine Rip (free)
  - Halved
  - Jaw Breaker
  - Cleaved
  - Heart Ripper
  - Curb Stomp

  You pick yours in the shop (the All Finishers pass unlocks every one). The winner can't be hurt while the move plays, and the round waits for it to finish. The old effect-only finishers are gone; if you owned one, you now own the matching cutscene finisher.
- **Dismemberment**: a killing shot or hit blows off the part it struck: head, an arm, a forearm, a leg or a shin. Explosions blow the body apart. The stumps keep pumping blood for a few seconds. With Blood set to Off, bodies stay whole.
- **Blood**: Settings → Blood has Off, Low (the default), Medium and High. Blood is always the colour of the fighter it came from. Pools on the floor appear at Medium and High only.
- **Weapon drops**: there are no supply crates. Weapons fall from the sky, and a beam of light marks where each one will land.
- **Sounds**: every sound effect is made from scratch by `sounds/make_sounds.py`. None come from Roblox. When the game is published, the workflow uploads them as Audio (only new or changed ones) and saves their IDs in `src/shared/SoundIds.luau`. Until then, the game uses Roblox's built-in sounds as a fallback.
  - For the upload to work, the `ROBLOX_API_KEY` key also needs the **assets** API with **Read** and **Write**.
  - To add it: create.roblox.com → Open Cloud → API Keys → edit your key → Add API System → Assets → tick Read and Write → Save.
  - The key stays the same, so you don't need to change the GitHub secret.
  - Roblox checks new audio before it plays. The new sounds may stay silent for a few minutes after the first upload.

## Code layout (Rojo)
- `src/shared/Sim`: the simulation (World, Player, Combat, Ragdoll, AI, Boss, Game), in the web game's units.
- `src/shared/Data`: maps, themes, weapons, moves, cosmetics. `src/shared/Net.luau`: binary snapshots and input.
- `src/server`: the 120 Hz game loop, bots, rewards (`Main.server.luau`), saves and Robux (`Profiles.luau`),
  rooms, codes, quick join, host controls and sandbox controls (`Rooms.luau`).
- `src/client`: camera and stage (`View`), fighters, weapons, items, effects and finishers (`Fx`), HUD, shop (`Menu`),
  main menu, rooms, pause and winner screens (`MainMenu`), The Warden (`BossView`), controls.

Build: `rojo build default.project.json -o RagdollRumble.rbxlx`.
