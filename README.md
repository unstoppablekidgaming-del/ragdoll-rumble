# Ragdoll Rumble

A floppy stick-figure brawler that runs in the browser — one HTML file, no install.

![screenshot](screenshot.png)

## Play

Open the site and pick a mode:

- **Solo vs Bots** — you against up to three CPU fighters.
- **Host Online** — creates a room with a 5-letter code and an invite link. Send either to your friends, fill any empty slots with bots, choose Versus / Tag / Boss Fight, and press **Start Online Match**.
- **Join Online** — type the host's code (or just open their invite link).
- **Tag vs Bots** and **Boss Fight** — the other modes, offline.

Fighters burst apart when they die. When the round ends, everyone is carried into the next stage: the pieces float back to the spawn points and snap together. 39 weapons and 35 stages. The round-deciding kill plays a slow-motion kill cam that rides the bullet, fist or blade into the hit (Settings: final kill, every kill, or off). Bots come in four skill levels (Easy, Normal, Hard, Expert) that each aim, react and block a step better than the last. Online friends see their ping in the corner.

Controls: move **A/D**, jump **W**, drop **S**, aim guns with the **mouse** (punches and melee weapons hit the way you walk), hit/shoot with **left click**, block with **right click**, throw your weapon with **T**. Arrow keys, F/Space and G/Shift also work, and so do gamepads. `Esc` pauses, `M` mutes.

## How online play works

The host's browser runs the match. Friends' browsers send their key presses and receive the game state about 30 times a second. There is no game server to run.

Friends reach the host in one of two ways:

1. **Relay (tried first):** traffic passes through free public MQTT servers (EMQX, HiveMQ and Eclipse Mosquitto) over secure websockets, compressed. This works on networks that block direct connections. The host listens on all three servers; a friend uses whichever one reaches the host.
2. **Direct (fallback):** a WebRTC peer-to-peer link set up through [PeerJS](https://peerjs.com)'s free public server.

- Up to 4 fighters per room (host + friends + bots).
- A friend who joins mid-match drops in next round; a friend who leaves is replaced by a bot.
- Some strict networks block peer-to-peer connections. If a friend can't connect, try a different network.

## Putting it on the web

The game is a single static file (`index.html`), so any static host works. For example, with **Cloudflare Pages**, **Netlify** or **Vercel**: sign in with GitHub, import this repository, leave the build command empty and the output folder as the repository root, then deploy. You get a link to share.

## Running locally

Open `index.html` in a browser. To test online play without the internet, run a local PeerJS server (`npx peer --port 9000`) and open the page with `?peerhost=localhost&peerport=9000` in two windows.
