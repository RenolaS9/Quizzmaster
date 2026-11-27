import { describe, expect, it } from "vitest"
import { splitCategory, stripClientIds } from "@razzia/common/quizzmaster"

describe("splitCategory", () => {
  it.each([
    [
      "ARVAA MINUSTA: Mikä on lempiväri?",
      "ARVAA MINUSTA",
      "Mikä on lempiväri?",
    ],
    ["ARVAA: Minkä ikäisenä?", "ARVAA", "Minkä ikäisenä?"],
    ["BONUS: kuka on presidentti", "BONUS", "kuka on presidentti"],
    ["ÄÖÅ TESTI: rivi", "ÄÖÅ TESTI", "rivi"],
  ])("badges the ALL-CAPS prefix of %s", (question, category, text) => {
    expect(splitCategory(question)).toEqual({ category, text })
  })

  it.each([
    "TOTTA VAI TARUA? Luule on lentänyt helikopterilla.",
    "BONUS - Juhlavieraat vs. Luule: Kahvi vai tee?",
    "Who invented the telephone?",
    "A: single letter is not a category",
    "Trivia: mixed case is not a category",
  ])("leaves %s alone", (question) => {
    expect(splitCategory(question)).toEqual({ category: null, text: question })
  })

  it("prefers an explicit upstream category and still strips the prefix", () => {
    expect(splitCategory("TRIVIA: Who?", "Round 1")).toEqual({
      category: "Round 1",
      text: "Who?",
    })
    expect(splitCategory("Who?", "  Music ")).toEqual({
      category: "Music",
      text: "Who?",
    })
    expect(splitCategory("Who?", "   ")).toEqual({
      category: null,
      text: "Who?",
    })
  })
})

describe("stripClientIds", () => {
  it("removes session ids at any depth", () => {
    expect(
      stripClientIds({
        name: "SHOW_LEADERBOARD",
        data: {
          leaderboard: [{ id: "s1", clientId: "secret", username: "A" }],
        },
      }),
    ).toEqual({
      name: "SHOW_LEADERBOARD",
      data: { leaderboard: [{ id: "s1", username: "A" }] },
    })
  })
})
