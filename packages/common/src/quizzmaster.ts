/**
 * Quizzmaster extras on top of upstream Razzia.
 *
 * Everything the fork adds that is shared between the server and the web app
 * lives here, so an upstream merge only ever touches a few one-line hooks.
 */

/**
 * Socket events added by the fork. The names deliberately avoid the
 * `game:`/`manager:` prefixes: the locale test scans source files for
 * `<namespace>:<key>` strings and would read those as translation keys.
 */
export const QM_EVENTS = {
  DISPLAY_JOIN: "display:join",
  DISPLAY_SUCCESS: "display:success",
  LOBBY_ROSTER: "lobby:roster",
  LOBBY_REQUEST: "lobby:request",
} as const

/** Socket.io room that big-screen displays of a game listen on. */
export const displayRoom = (gameId: string) => `${gameId}:display`

// ── Streak bonus ───────────────────────────────────────────────────────────

export const STREAK_BONUS = {
  /** The bonus starts from this many correct answers in a row. */
  MIN_STREAK: 2,
  /** Default points per answer in the streak beyond the first. */
  POINTS_PER_STEP: 50,
} as const

/**
 * Same rule as the old Quizzmaster fork: (streak - 1) * 50 from streak 2.
 * The server sets the step with STREAK_BONUS_POINTS (0 turns it off).
 */
export const streakBonus = (
  streak: number,
  pointsPerStep: number = STREAK_BONUS.POINTS_PER_STEP,
): number =>
  streak >= STREAK_BONUS.MIN_STREAK ? (streak - 1) * pointsPerStep : 0

// ── Category badge ─────────────────────────────────────────────────────────

/** An ALL-CAPS prefix before ": ", e.g. `TRIVIA: Who invented...`. */
export const CATEGORY_PREFIX_RE = /^([A-ZÄÖÅ][A-ZÄÖÅ\s]{1,}): (.+)$/su

export interface SplitQuestion {
  category: string | null
  text: string
}

/**
 * Splits a question into the badge to show and the text to display. An
 * explicit upstream `category` wins for the badge; an ALL-CAPS prefix in the
 * text is always stripped from the displayed text.
 */
export const splitCategory = (
  question: string,
  category?: string,
): SplitQuestion => {
  const explicit = category?.trim() ? category.trim() : null
  const match = CATEGORY_PREFIX_RE.exec(question)

  if (!match) {
    return { category: explicit, text: question }
  }

  return { category: explicit ?? match[1].trim(), text: match[2] }
}

// ── Lobby / active games ───────────────────────────────────────────────────

export interface LobbyPlayer {
  username: string
  connected: boolean
}

export interface ActiveGame {
  gameId: string
  inviteCode: string
  subject: string
  players: number
  started: boolean
  managerConnected: boolean
}

/** Removes `clientId` (session subject) from anything mirrored to displays. */
export const stripClientIds = <T>(value: T): T => {
  if (Array.isArray(value)) {
    return value.map(stripClientIds) as T
  }

  if (value !== null && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value)
        .filter(([key]) => key !== "clientId")
        .map(([key, inner]) => [key, stripClientIds(inner)]),
    ) as T
  }

  return value
}
