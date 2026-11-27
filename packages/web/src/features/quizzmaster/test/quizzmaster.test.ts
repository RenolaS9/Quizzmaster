import fs from "fs"
import { extname, join } from "path"
import { afterEach, describe, expect, it, vi } from "vitest"
import {
  categoryColor,
  confettiColors,
  defaultLanguageFromBranding,
  markLanguageChosen,
  rememberedPassword,
  streakMessageKey,
} from "@razzia/web/features/quizzmaster/utils"

const SRC = join(import.meta.dirname, "../../..")
const LOCALES = join(SRC, "locales")

const createStorage = () => {
  const data = new Map<string, string>()

  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => data.set(key, value),
    removeItem: (key: string) => data.delete(key),
  }
}

afterEach(() => {
  vi.unstubAllGlobals()
})

const flatten = (messages: Record<string, unknown>, prefix = ""): string[] =>
  Object.entries(messages).flatMap(([key, value]) =>
    typeof value === "object" && value !== null
      ? flatten(value as Record<string, unknown>, `${prefix}${key}.`)
      : [`${prefix}${key}`],
  )

const listSources = (dir: string): string[] =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name)

    if (entry.isDirectory()) {
      return listSources(path)
    }

    return [".ts", ".tsx"].includes(extname(entry.name)) &&
      !entry.name.includes(".test.")
      ? [path]
      : []
  })

const keysOf = (lang: string) =>
  new Set(
    flatten(
      JSON.parse(
        fs.readFileSync(join(LOCALES, lang, "quizzmaster.json"), "utf-8"),
      ) as Record<string, unknown>,
    ),
  )

describe("quizzmaster translations", () => {
  const used = new Set(
    listSources(SRC).flatMap((file) =>
      Array.from(
        fs
          .readFileSync(file, "utf-8")
          .matchAll(/["'`]quizzmaster:([\w.-]+)["'`]/gu),
        ([, key]) => key,
      ),
    ),
  )

  it("finds the keys the code uses", () => {
    expect(used.size).toBeGreaterThan(10)
  })

  it.each(["en", "fi"])("%s has every key the code uses", (lang) => {
    const keys = keysOf(lang)

    expect([...used].filter((key) => !keys.has(key))).toEqual([])
  })

  it("translates the old fork's Finnish strings", () => {
    const fi = JSON.parse(
      fs.readFileSync(join(LOCALES, "fi", "quizzmaster.json"), "utf-8"),
    ) as { managerLink: string; streak: { inARow: string } }

    expect(fi.managerLink).toBe("pelinjohtaja →")
    expect(fi.streak.inARow).toBe("🔥 {{n}}x peräkkäin!")
  })
})

describe("streak messages", () => {
  it.each([
    [false, 4, null],
    [true, 1, null],
    [true, 2, "quizzmaster:streak.inARow"],
    [true, 3, "quizzmaster:streak.amazing"],
    [true, 4, "quizzmaster:streak.amazing"],
    [true, 5, "quizzmaster:streak.onFire"],
  ] as const)("correct=%s streak=%d -> %s", (correct, streak, key) => {
    expect(streakMessageKey(correct, streak)).toBe(key)
  })
})

describe("category colour", () => {
  it("gives the same category the same colour", () => {
    expect(categoryColor("ARVAA MINUSTA")).toBe(categoryColor("ARVAA MINUSTA"))
    expect(categoryColor("ARVAA MINUSTA")).toMatch(/^var\(--color-/u)
  })
})

describe("remembered manager password", () => {
  it("stores, reads and clears the password", () => {
    vi.stubGlobal("localStorage", createStorage())

    rememberedPassword.set("secret")
    expect(rememberedPassword.get()).toBe("secret")
    rememberedPassword.clear()
    expect(rememberedPassword.get()).toBeNull()
  })

  it("does not throw without storage", () => {
    vi.stubGlobal("localStorage", undefined)

    expect(rememberedPassword.get()).toBeNull()
  })
})

describe("default language from branding", () => {
  it("applies the branded language on a first visit", () => {
    vi.stubGlobal("localStorage", createStorage())
    const change = vi.fn()

    defaultLanguageFromBranding({ language: "fi" }, change)

    expect(change).toHaveBeenCalledWith("fi")
  })

  it("keeps the language the viewer picked", () => {
    vi.stubGlobal("localStorage", createStorage())
    const change = vi.fn()

    markLanguageChosen()
    defaultLanguageFromBranding({ language: "fi" }, change)

    expect(change).not.toHaveBeenCalled()
  })

  it("does nothing without a branded language", () => {
    const change = vi.fn()

    defaultLanguageFromBranding({ appName: "X" }, change)
    defaultLanguageFromBranding(null, change)

    expect(change).not.toHaveBeenCalled()
  })
})

describe("confetti colours", () => {
  it("uses the branded palette, plus white", () => {
    const palette: Record<string, string> = {
      "--color-primary": "#4f46e5",
      "--color-answer-1": "#b45309",
      "--color-correct": "var(--color-green-500)",
    }

    vi.stubGlobal("document", { documentElement: {} })
    vi.stubGlobal("getComputedStyle", () => ({
      getPropertyValue: (name: string) => palette[name] ?? "",
    }))

    expect(confettiColors()).toEqual(["#4f46e5", "#b45309", "#ffffff"])
  })
})
