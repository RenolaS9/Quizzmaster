# Quizzmaster

Quizzmaster is a fork of [Razzia](https://github.com/Ralex91/Razzia) (formerly
Rahoot) that keeps the extras of the old Quizzmaster fork, rebuilt on Razzia
4.1. Everything below is on top of upstream. Upstream's own docs still apply.

## Extras

| Extra                                                                                                                                         | Where                                                        |
| --------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| `/display?pin=XXXXXX`: a big-screen spectator mode (lobby with QR and live roster, then the manager's view of every screen, with no controls) | `pages/display.tsx`, `Game.addDisplay`                       |
| Streak bonus: `(streak - 1) * STREAK_BONUS_POINTS` from two right answers in a row, and fire messages on the player's phone                   | `scoring/round.ts`, `ResultExtras`                           |
| The right answer on the player's result screen                                                                                                | `round-manager.ts`, `ResultExtras`                           |
| Full final standings under the podium                                                                                                         | `FinalStandings`                                             |
| Players see the live lobby roster                                                                                                             | `LobbyRoster`, `lobby:roster`                                |
| Active games tab, and control of any game from another device with a manager session                                                          | `GET /api/games`, `ConfigActiveGames`, `takeOverManagerGame` |
| The manager password remembered in `localStorage`, with automatic login                                                                       | `features/quizzmaster/utils.ts`                              |
| A "pelinjohtaja →" link on the home page, and a display link in the lobby                                                                     | `ManagerLink`, `DisplayLink`                                 |
| An ALL-CAPS `CATEGORY:` prefix shown as a badge; an upstream `category` wins                                                                  | `splitCategory`, `QuestionText`                              |
| Confetti in the branded colours                                                                                                               | `confettiColors`                                             |
| Finnish UI, and a `language` default in `branding/theme.json`                                                                                 | `locales/fi`, `defaultLanguageFromBranding`                  |
| Results migrated from the old fork open as standings only                                                                                     | `ResultStandings`                                            |

The code lives in `quizzmaster` files: `common/src/quizzmaster.ts`,
`socket/src/{handlers,services/game}/quizzmaster.ts`,
`web/src/features/quizzmaster/` and `locales/*/quizzmaster.json`. Upstream
files only carry one-line hooks, so upstream merges stay small.

## Configuration

Upstream's environment variables, plus:

| Variable              | Default | What it does                                                                                                                                        |
| --------------------- | ------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `STREAK_BONUS_POINTS` | `50`    | Points per answer in a streak beyond the first. `0` turns the bonus off. The e2e servers run with `0`, because upstream's specs check exact points. |

`config/branding/theme.json` also accepts `"language": "fi"`. It is applied
until the viewer picks a language with the switcher.

## Migrating an old Quizzmaster config

```bash
node packages/socket/scripts/migrate-quizzmaster.ts \
  --from /path/to/old/config --to /path/to/new/config \
  [--write-env /path/to/.env]
```

The script runs on Node 26 with no dependencies, and it only reads the source.
It does the following:

- Quizzes get `solutions`, `media`, `type` and `gameMode`, and a stable `id`
  taken from the file name. Question texts stay as they are.
- `images/` is copied to `media/`, and `/images/x` links are rewritten.
- Results are converted to the 4.1 format. The originals are kept unchanged in
  `results/legacy-quizzmaster/`.
- The Quizzmaster branding is added.
- `game.json` is not copied. With `--write-env`, the password goes into a
  `0600` env file along with a new `JWT_SECRET` and `PUID`/`PGID`. The
  password is never printed.
