import { execFileSync } from "child_process"
import fs from "fs"
import { tmpdir } from "os"
import { join } from "path"
import { describe, expect, it } from "vitest"
import {
  getPath,
  getQuizz,
  getResultById,
  getResultsMeta,
} from "@razzia/socket/services/config"
import { listMedia } from "@razzia/socket/services/media"

const SCRIPT = join(
  import.meta.dirname,
  "../../../scripts/migrate-quizzmaster.ts",
)

const PNG = Buffer.from(
  "89504e470d0a1a0a0000000d4948445200000001000000010806000000",
  "hex",
)

/** An old Quizzmaster config, in the fork's format. */
const createOldConfig = () => {
  const dir = fs.mkdtempSync(join(tmpdir(), "quizzmaster-old-"))

  fs.mkdirSync(join(dir, "quizz"))
  fs.mkdirSync(join(dir, "images"))
  fs.mkdirSync(join(dir, "results"))
  fs.writeFileSync(join(dir, "images", "abc-123.png"), PNG)
  fs.writeFileSync(
    join(dir, "game.json"),
    JSON.stringify({ managerPassword: "pw-from-game-json" }),
  )
  fs.writeFileSync(
    join(dir, "quizz", "party.json"),
    JSON.stringify({
      subject: "Party",
      questions: [
        {
          question: "ARVAA: How old?",
          answers: ["18", "22", "26", "30"],
          solution: 2,
          cooldown: 5,
          time: 20,
          image: "/images/abc-123.png",
        },
        {
          question: "TOTTA VAI TARUA? It is true.",
          answers: ["Totta", "Tarua"],
          solution: 0,
          cooldown: 5,
          time: 15,
          image: "https://placehold.co/600x400.png",
        },
      ],
    }),
  )
  fs.writeFileSync(
    join(dir, "results", "2026-04-04T13-24-44-872Z-51d7bbcd.json"),
    JSON.stringify({
      gameId: "51d7bbcd",
      subject: "Party",
      date: "2026-04-04T13:24:44.872Z",
      leaderboard: [
        { id: "a", clientId: "c1", username: "Bob", points: 100 },
        { id: "b", clientId: "c2", username: "Alice", points: 300 },
      ],
    }),
  )

  return dir
}

const run = (...args: string[]) =>
  execFileSync(process.execPath, [SCRIPT, ...args], { encoding: "utf-8" })

describe("migrate-quizzmaster", () => {
  it("produces a config the 4.1 loader reads unchanged", () => {
    const from = createOldConfig()
    const envFile = join(fs.mkdtempSync(join(tmpdir(), "qm-env-")), ".env")
    const output = run(
      "--from",
      from,
      "--to",
      getPath(),
      "--write-env",
      envFile,
    )
    const before = fs.readFileSync(join(getPath(), "quizz", "party.json"))

    expect(getQuizz()).toEqual([
      {
        id: "party",
        gameMode: "quiz",
        subject: "Party",
        questions: [
          {
            type: "single",
            question: "ARVAA: How old?",
            answers: ["18", "22", "26", "30"],
            solutions: [2],
            cooldown: 5,
            time: 20,
            media: { type: "image", url: "/media/abc-123.png" },
          },
          {
            type: "single",
            question: "TOTTA VAI TARUA? It is true.",
            answers: ["Totta", "Tarua"],
            solutions: [0],
            cooldown: 5,
            time: 15,
            media: { type: "image", url: "https://placehold.co/600x400.png" },
          },
        ],
      },
    ])

    // The stable id means the loader did not need to rewrite the file
    expect(fs.readFileSync(join(getPath(), "quizz", "party.json"))).toEqual(
      before,
    )
    expect(listMedia().map((m) => m.url)).toEqual(["/media/abc-123.png"])
    expect(fs.readFileSync(join(getPath(), "media", "abc-123.png"))).toEqual(
      PNG,
    )

    const [meta] = getResultsMeta()

    expect(meta).toMatchObject({ subject: "Party", playerCount: 2 })
    expect(getResultById(meta.id).players).toEqual([
      { username: "Alice", points: 300, rank: 1 },
      { username: "Bob", points: 100, rank: 2 },
    ])
    expect(
      fs.readFileSync(
        join(
          getPath(),
          "results/legacy-quizzmaster/2026-04-04T13-24-44-872Z-51d7bbcd.json",
        ),
      ),
    ).toEqual(
      fs.readFileSync(
        join(from, "results/2026-04-04T13-24-44-872Z-51d7bbcd.json"),
      ),
    )
    expect(
      JSON.parse(
        fs.readFileSync(join(getPath(), "branding", "theme.json"), "utf-8"),
      ),
    ).toMatchObject({ appName: "Quizzmaster", language: "fi" })

    // The password moves to the 0600 env file and is never printed
    expect(fs.statSync(envFile).mode & 0o777).toBe(0o600)
    expect(fs.readFileSync(envFile, "utf-8")).toMatch(
      /^MANAGER_PASSWORD='pw-from-game-json'\nJWT_SECRET='[0-9a-f]{64}'\nPUID=1000\nPGID=1000\n$/u,
    )
    expect(output).not.toContain("pw-from-game-json")
    expect(fs.existsSync(join(getPath(), "game.json"))).toBe(false)

    // The source is untouched
    expect(fs.readdirSync(join(from, "quizz"))).toEqual(["party.json"])
    expect(
      JSON.parse(fs.readFileSync(join(from, "quizz", "party.json"), "utf-8")),
    ).toMatchObject({ questions: [{ solution: 2 }, { solution: 0 }] })
  })

  it("refuses to write into a folder that is not empty", () => {
    const from = createOldConfig()

    expect(() => run("--from", from, "--to", from)).toThrow()
  })
})
