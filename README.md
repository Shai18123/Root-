# Thicket 🌲

An asymmetric woodland war for 2–4 friends that runs in the browser. Inspired by games like Root, with its own rules, map and factions.

## Put it online (GitHub Pages)
1. Create a new public repo on GitHub, e.g. `thicket`.
2. Upload `index.html` (and this README): **Add file → Upload files → Commit**.
3. Go to **Settings → Pages**, set **Source: Deploy from a branch** with **Branch: `main` / root**, then **Save**.
4. After a minute your game is live at `https://<your-username>.github.io/thicket/`.

## Play with friends
- One person clicks **Host a game** and sends the room code or link to the others.
- Friends open the link and click **Join**.
- The host clicks **Start game** once 2–4 players are in.

Game messages travel through three free public MQTT relay servers at once (EMQX, HiveMQ, Mosquitto), so it works even on networks that block direct browser-to-browser links. No server of your own is needed. Anyone who knows a room code could read that room's messages, so don't put anything private in player names. The host's tab runs the game, so **the host must keep their tab open**.

## If someone can't connect
The page shows a code such as `E2 · relays 0/5 · Android Chrome · IN-APP`. What it means:

| Code | Meaning | Usual fix |
|---|---|---|
| E1 | The connection code didn't load | Check internet; turn off ad blocker |
| E2 | No matchmaking relay reachable (`relays 0/N`) | Turn off ad blocker/VPN, switch Wi-Fi ↔ mobile data |
| E3 | Nobody answered in the room | Check the code; host must keep the game open |
| E5 | Lost connection to the host | Host closed or locked their phone |

`IN-APP` means the link was opened inside WhatsApp/Instagram/etc. Open it in Chrome or Safari instead.

## Rules
Pick a faction in the lobby. Each turn you get **3 actions**: **Recruit** (at your camp), **Build** (where you rule), **Move** (to an adjacent clearing), **Battle**.
You **rule** a clearing when you have the most pieces there. At the end of your turn you score 1 VP per clearing you rule. **First to 25 VP wins.**

- 🎯 **Quests:** everyone has 2 public goals. Complete one at the end of your turn for bonus VP, then draw a new one.
- 💎 **Relics:** clearings 2, 6, 7 and 11 hold relics. Rule one at the end of your turn to claim it (+2 VP).
- 🍂 **Seasons:** every round a random season bends one rule (4 actions, stronger attacks, extra recruits…).

| Faction | Power |
|---|---|
| 🦡 Badger Hold | Recruits 2 at a time |
| 🐦 Heron Court | Moves up to 2 clearings |
| 🦔 Hedgehog Guard | Takes 1 less hit when defending |
| 🦋 Moth Swarm | +1 VP per enemy piece it removes |
| 🦦 Otter Traders | First move each turn is free |
| 🦊 Fox Raiders | +1 hit when attacking |
| 🦉 Owl Watch | +1 VP per camp each turn |
| 🐸 Frog Mire | Can recruit in any clearing it rules |

## Rejoining
- **Guests:** reload the page and tap **🔁 Rejoin room**. You get your old seat back. If the host drops, guests reconnect on their own.
- **Host:** reload and tap **🔁 Resume your game**. The game is saved in your browser after every move.
- If a player is away on their turn, the host can tap **Skip turn**.

## Code layout
Plain HTML/CSS/JS with no build step: edit a file, push, and it's live.

| File | What's in it |
|---|---|
| `index.html` | Page markup only |
| `css/style.css` | All styling (phone layout at the bottom) |
| `js/data.js` | **Game content**: factions, map, quests, seasons. Add new content here |
| `js/rules.js` | Pure game rules plus self-tests (no page or network code) |
| `js/util.js` | Shared page state and helpers |
| `js/net.js` | Connection layer (MQTT relays), presence, retries, error codes |
| `js/lobby.js` | Host/join, faction picker, rejoin/resume |
| `js/board.js` | Side panels, and the flat map used when 3D isn't available |
| `js/board3d.js` | The 3D tabletop board (Three.js): scenery, figures, glows, tapping clearings, and the move/battle/special animations |
| `assets/models/` | 3D models: Kenney scenery, plus our figures and camp tower (`fig_*.glb`, `camp_tower.glb`) |
| `tools/models.py` | Blender script that builds the figures and tower. Rebuild with `blender -b --python tools/models.py -- assets/models preview.png` |
| `tools/sim.js` | Balance check: `node tools/sim.js .` plays 400 random games and prints win rates per faction |
| `RULES.md` | The full player guide: rules, scoring, and every faction |
| `js/main.js` | Button wiring and startup |

**Add a faction:** add one line to `FACTIONS` in `js/data.js`, then handle its `power` in `js/rules.js`.
**Add a quest or season:** add one line to `QUESTS` or `SEASONS` in `js/data.js` (seasons also need their effect in `rules.js`).

## Credits

3D scenery (trees, rocks, plants) from the **Nature Kit by Kenney** (www.kenney.nl), CC0 public domain. 3D engine: [Three.js](https://threejs.org) (MIT).

## Also here: Snakes and Ladders
`snakes/` is a separate small game for 2–4 friends, live at https://shai18123.github.io/Root-/snakes/. Rules are in `snakes/game.js`, everything else in `snakes/index.html`. Check the rules with `node tools/snakes-test.mjs`.

## Also here: Poker
`poker/` is Texas Hold'em with play chips for 2–6 friends, live at https://shai18123.github.io/Root-/poker/. Rules are in `poker/game.js`, everything else in `poker/index.html`. Check the rules with `node tools/poker-test.mjs`. Each player is sent only their own cards, but the host's browser deals, so it holds everyone's.
