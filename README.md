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

The browsers connect to each other directly (WebRTC via PeerJS's free public broker), so you don't need a server. The host's tab runs the game, so **the host must keep their tab open**.

## Rules
3 actions per turn: **Recruit** (at your camp), **Build** (where you rule), **Move** (to an adjacent clearing), **Battle**.
You rule a clearing when you have the most pieces there. At the end of your turn you score 1 VP per clearing you rule. The first player to 20 VP wins.

| Faction | Power |
|---|---|
| Badger Hold | Recruits 2 at a time |
| Heron Court | Moves up to 2 clearings |
| Hedgehog Guard | Takes 1 less hit when defending |
| Moth Swarm | +1 VP per enemy piece it removes |
