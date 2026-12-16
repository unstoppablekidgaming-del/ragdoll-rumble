# Ragdoll Rumble

A floppy stick-figure brawler that runs in the browser — one HTML file, no install.

![screenshot](screenshot.png)

## Play

Open the site and pick a mode:

- **Solo vs Bots** — you against CPU fighters (up to 8 fighters in total).
- **Online Rooms** — 20 rooms on our own server; pick one, and an empty room makes you the host.
- **Quick Join** — drops you into a random open online room. If none are open, it opens a public room for the next person who presses Quick Join; the match starts 5 seconds after they arrive.
- **Host Online** — creates a room with a 5-letter code and an invite link. Send either to your friends, fill any empty slots with bots, choose Versus / Tag / Boss Fight, and press **Start Online Match**.
- **Join by Code** — type the host's code (or just open their invite link).
- **Cage Fight** — a walled arena with fists and melee weapons only.
- **Tag** and **Boss Fight** — the other modes.

Type your name on the main menu. The **Locker** has 20 hats, 20 outfits and 20 pairs of shoes to mix and match; your look shows online too. Local fighters each have a **Style** button.

Fighters burst apart when they die. When the round ends, everyone is carried into the next stage: the pieces float back to the spawn points and snap together. 39 weapons and 44 stages (3 of them cage arenas). The round-deciding kill plays a slow-motion kill cam that rides the bullet, fist or blade into the hit (Settings: final kill, every kill, or off). Bots come in four skill levels (Easy, Normal, Hard, Expert) that each aim, react and block a step better than the last. Online friends see their ping in the corner.

Controls: move **A/D**, jump **W**, drop **S**, aim guns with the **mouse** (punches and melee weapons hit the way you walk), hit/shoot with **left click**, block with **right click**, throw your weapon with **T**. Arrow keys, F/Space and G/Shift also work, and so do gamepads. `Esc` pauses, `M` mutes.

## How online play works

The host's browser runs the match. Friends' browsers send their key presses and receive the game state about 30 times a second. A friend's own fighter moves on their screen straight away; the host still decides hits, damage and knockback. There is no game server to run.

Rooms made with **Host Online** are private unless the host turns on **Public** in the room bar. Public rooms announce themselves on the relay servers every 2 seconds so Quick Join can find them.

Friends reach the host in one of two ways:

1. **Relay (tried first):** traffic passes through free public MQTT servers (EMQX, HiveMQ and Eclipse Mosquitto) over secure websockets, compressed. This works on networks that block direct connections. The host listens on all three servers; a friend uses whichever one reaches the host.
2. **Direct (fallback):** a WebRTC peer-to-peer link set up through [PeerJS](https://peerjs.com)'s free public server.

- Up to 8 fighters per room (host + friends + bots).
- A friend who joins mid-match drops in next round; a friend who leaves is replaced by a bot.
- Some strict networks block peer-to-peer connections. If a friend can't connect, try a different network.

## Room server (20 online rooms)

The `server/` folder is a tiny Cloudflare Worker that runs 20 fixed rooms (up to 8 fighters each). Everyone connects straight to it, which is much faster than the public relays. The first player in a room hosts the match; the server just passes messages along. If the host leaves, the next player takes over the room.

Deploy it from the Cloudflare dashboard: **Workers & Pages → Create → Import a repository** → pick this repo → set **Root directory** to `server` → **Deploy**. Cloudflare gives it an address like `https://ragdoll-rumble-rooms.<your-name>.workers.dev`; that address is set as `ROOM_SRV` in `index.html` (currently `https://ragdoll-rumble.unstoppablekidgaming.workers.dev`). Until then, Online Rooms shows "not set up yet" and Quick Join uses the public relays.

## Putting it on the web

The game is a single static file (`index.html`), so any static host works. For example, with **Cloudflare Pages**, **Netlify** or **Vercel**: sign in with GitHub, import this repository, leave the build command empty and the output folder as the repository root, then deploy. You get a link to share.

## Running locally

Open `index.html` in a browser. To test online play without the internet, run a local PeerJS server (`npx peer --port 9000`) and open the page with `?peerhost=localhost&peerport=9000` in two windows.

## Art credits

Weapon sprites, explosions, particles, crates and the liminal stage textures are from [Kenney](https://www.kenney.nl) (Weapon Pack, Particle Pack, Explosion Pack, Platformer Pack Remastered, Retro Textures Liminal), all released under CC0.
