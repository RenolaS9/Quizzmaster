import type { BrandingTheme } from "@razzia/web/branding"

// ── Remembered manager password (old fork behaviour) ───────────────────────
//
// The fork kept the manager password in localStorage and logged in with it
// automatically. Upstream already keeps a 12 h manager session; the password
// is what survives past it (and past a server restart without JWT_SECRET).

const PASSWORD_KEY = "quizzmaster.managerPassword"

const safely = <T>(action: () => T): T | null => {
  try {
    return action()
  } catch {
    return null
  }
}

export const rememberedPassword = {
  get: () => safely(() => localStorage.getItem(PASSWORD_KEY)),
  set: (password: string) =>
    safely(() => localStorage.setItem(PASSWORD_KEY, password)),
  clear: () => safely(() => localStorage.removeItem(PASSWORD_KEY)),
}

// ── Streak messages ────────────────────────────────────────────────────────

/** The fork's escalating messages: 2 in a row, 3+, 5+. */
export const streakMessageKey = (
  correct: boolean,
  streak = 0,
): string | null => {
  if (!correct || streak < 2) {
    return null
  }

  if (streak >= 5) {
    return "quizzmaster:streak.onFire"
  }

  if (streak >= 3) {
    return "quizzmaster:streak.amazing"
  }

  return "quizzmaster:streak.inARow"
}

// ── Category badge colour ──────────────────────────────────────────────────

const BADGE_COLORS = [
  "var(--color-answer-1)",
  "var(--color-answer-2)",
  "var(--color-answer-3)",
  "var(--color-answer-4)",
  "var(--color-primary)",
]

/** Same category, same colour, from the branded answer palette. */
export const categoryColor = (label: string): string => {
  let hash = 0

  for (const char of label) {
    hash = (Math.imul(hash, 31) + char.charCodeAt(0)) | 0
  }

  return BADGE_COLORS[Math.abs(hash) % BADGE_COLORS.length]
}

// ── Confetti in the brand colours ──────────────────────────────────────────

const CONFETTI_TOKENS = [
  "--color-primary",
  "--color-answer-1",
  "--color-answer-2",
  "--color-answer-3",
  "--color-answer-4",
  "--color-correct",
]

export const confettiColors = (): string[] => {
  const style = getComputedStyle(document.documentElement)
  const colors = CONFETTI_TOKENS.map((token) =>
    style.getPropertyValue(token).trim(),
  ).filter((color) => color && !color.startsWith("var("))

  return [...colors, "#ffffff"]
}

// ── Default UI language from branding ──────────────────────────────────────

// The language detector caches its own guess under "i18nextLng" on every
// start, so an explicit pick from the switcher is recorded separately.
const LANGUAGE_CHOSEN_KEY = "quizzmaster.languageChosen"

export const markLanguageChosen = () =>
  safely(() => localStorage.setItem(LANGUAGE_CHOSEN_KEY, "1"))

/**
 * Applies `language` from config/branding/theme.json, unless the viewer
 * already picked a language with the switcher.
 */
export const defaultLanguageFromBranding = (
  theme: BrandingTheme | null,
  changeLanguage: (_lang: string) => unknown,
): void => {
  if (!theme?.language) {
    return
  }

  const chosen = safely(() => localStorage.getItem(LANGUAGE_CHOSEN_KEY))

  if (chosen) {
    return
  }

  void changeLanguage(theme.language)
}
