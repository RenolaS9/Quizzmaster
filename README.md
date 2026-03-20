# Quizzmaster

A heavily customised fork of [Rahoot](https://github.com/Ralex91/Rahoot) — itself an open-source Kahoot! clone — built for **Luule's 60th birthday party** ("Luulikus maximus"). Most of the core game engine comes from Rahoot; everything listed below was added or changed on top of it.

---

## What's different from Rahoot

### Theme & branding
- Sage green / warm cream / gold colour palette (`#7d9e7a`, `#f5f0e8`, `#c9a84c`)
- Dark forest gradient background instead of a static image
- "Luulikus maximus 🎂" title replaces the Rahoot logo

### Quiz editor
- Full in-browser quiz editor (create, edit, delete quizzes without touching JSON)
- 4-step animated question wizard: question text → image → answers → timing
- Image upload: drag/drop or file picker — images are stored on the server under `config/images/` and served via nginx
- Generic ALL-CAPS category detection: any question prefixed with `CATEGORY: text` automatically gets a coloured badge (e.g. `TRIVIA: Who invented...`)

### Multiple simultaneous games
- Run several games at the same time from one server
- Active games panel on the manager dashboard — jump straight to any game's control view or open the display screen
- Any game can be controlled from a different device using the manager password as a fallback credential

### Spectator / display mode (`/display?pin=XXXX`)
- Big-screen view that mirrors game state without controls
- Shows QR code + player lobby; follows the game as it progresses
- Designed to run on a projector or TV while the game master uses a phone

### Player lobby improvements
- Players see who has already joined (live animated roster)
- Late joiners immediately see the existing roster
- Disconnected players can rejoin a game in progress
- Closing a tab before the game starts removes you from the lobby cleanly

### Manager quality-of-life
- Password saved to `localStorage` — auto-login on return visits
- "pelinjohtaja →" link on the home page for quick manager access
- Control tab reconnects automatically if the connection drops (30-second grace period before a game is considered abandoned)
- Multiple manager tabs for the same game stay in sync; closing one doesn't kill the game

### Scoring
- Streak bonuses: consecutive correct answers award extra points (🔥 badges)
- Full leaderboard shown at game end, not just the top 3
- Results saved to `config/results/` as JSON; viewable from the manager dashboard
- Birthday-themed confetti (green / gold) on the podium screen

---

## Getting started

### With Docker (recommended)

```bash
git clone https://github.com/RenolaS9/Quizzmaster.git
cd Quizzmaster
cp compose.yml docker-compose.yml   # edit ports / paths as needed
docker compose up -d
```

The app is available at http://localhost:3000 (or whichever port you configure).

### Configuration

**`config/game.json`** — created automatically on first run:
```json
{
  "managerPassword": "PASSWORD"
}
```
Change `managerPassword` before use — the default value intentionally blocks manager access.

**Quizzes** live in `config/quizz/*.json` and can also be created/edited entirely from the manager UI.

**Uploaded images** are stored in `config/images/` and served at `/images/<filename>`.

---

## Running without Docker

```bash
pnpm install
pnpm run dev      # development
pnpm run build && pnpm start  # production
```

Requires Node.js 22+ and pnpm.

---

## Credits

Built on top of [Rahoot](https://github.com/Ralex91/Rahoot) by [@Ralex91](https://github.com/Ralex91), which is an open-source Kahoot! clone. The socket/game engine, monorepo structure, and base UI components all originate from that project. Everything described in "What's different" above was added for this fork.
