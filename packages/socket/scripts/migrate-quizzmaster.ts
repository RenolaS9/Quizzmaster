/**
 * Migrates an old Quizzmaster (Rahoot fork) `config/` folder to the Razzia
 * 4.1 layout, into a NEW folder. The source is only ever read.
 *
 *   node packages/socket/scripts/migrate-quizzmaster.ts \
 *     --from <old config> --to <new config> [--write-env <path>] [--no-branding]
 *
 * Runs on plain Node 26 (type stripping), no dependencies.
 *
 * - quizz/*.json   `solution` -> `solutions: [n]`, `image` -> `media`, adds
 *                  `type`/`gameMode` and a stable `id` (the file name), so
 *                  the server never rewrites the file on first load.
 *                  Question texts are kept verbatim: the "CATEGORY:" prefix
 *                  becomes a badge in the UI, it is not moved to `category`
 *                  (which would change when the leaderboard is shown).
 * - images/*       copied to media/, `/images/x` references -> `/media/x`.
 * - results/*.json converted to the 4.1 result shape (players + ranks; the
 *                  fork never stored per-question answers). The original
 *                  files are kept byte for byte in results/legacy-quizzmaster/
 *                  (a subfolder, which the app does not list).
 * - branding/      the Quizzmaster theme from scripts/quizzmaster/branding.
 * - game.json      NOT copied: the password moves to MANAGER_PASSWORD. With
 *                  --write-env it is written there (mode 0600) along with a
 *                  fresh JWT_SECRET and PUID/PGID, and never printed.
 */
import { randomBytes } from "node:crypto"
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

const HERE = path.dirname(fileURLToPath(import.meta.url))
const BRANDING_TEMPLATE = path.join(HERE, "quizzmaster", "branding")

export const LEGACY_RESULTS = "legacy-quizzmaster"

const OLD_IMAGE_PREFIX = "/images/"
const MEDIA_PREFIX = "/media/"
const MEDIA_NAME =
  /^[A-Za-z0-9_-]+\.(?:png|jpe?g|webp|gif|mp3|ogg|wav|mp4|webm)$/u

interface OldQuestion {
  type?: string
  question: string
  answers: string[]
  solution?: number
  solutions?: number[]
  cooldown: number
  time: number
  image?: string
  media?: { type?: string; url: string }
}

interface OldQuizz {
  gameMode?: string
  subject: string
  questions: OldQuestion[]
}

interface OldResult {
  subject: string
  date: string
  leaderboard?: Array<{ username: string; points: number }>
}

export interface MigratedQuestion {
  type: string
  question: string
  answers: string[]
  solutions: number[]
  cooldown: number
  time: number
  media?: { type?: string; url: string }
}

interface Args {
  from: string
  to: string
  writeEnv?: string
  branding: boolean
}

class MigrationError extends Error {}

const parseArgs = (argv: string[]): Args => {
  const options = new Map<string, string>()
  let branding = true

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]

    if (arg === "--no-branding") {
      branding = false
    } else if (["--from", "--to", "--write-env"].includes(arg)) {
      i += 1
      options.set(arg, argv[i])
    } else {
      throw new MigrationError(`unknown argument ${arg}`)
    }
  }

  const from = options.get("--from")
  const to = options.get("--to")

  if (!from || !to) {
    throw new MigrationError(
      "usage: --from <old config> --to <new config> [--write-env <path>]",
    )
  }

  return { from, to, writeEnv: options.get("--write-env"), branding }
}

const readJson = (file: string): unknown =>
  JSON.parse(fs.readFileSync(file, "utf-8"))

const writeJson = (file: string, data: unknown) => {
  fs.writeFileSync(file, `${JSON.stringify(data, null, 2)}\n`)
}

const listJson = (dir: string): string[] =>
  fs.existsSync(dir)
    ? fs
        .readdirSync(dir)
        .filter((file) => file.endsWith(".json"))
        .filter((file) => fs.lstatSync(path.join(dir, file)).isFile())
        .sort()
    : []

export const migrateMediaUrl = (url: string): string =>
  url.startsWith(OLD_IMAGE_PREFIX)
    ? `${MEDIA_PREFIX}${url.slice(OLD_IMAGE_PREFIX.length)}`
    : url

export const migrateQuestion = (question: OldQuestion): MigratedQuestion => {
  const solutions =
    question.solutions ??
    (question.solution === undefined ? [] : [question.solution])
  const valid =
    solutions.length > 0 &&
    solutions.every(
      (s) => Number.isInteger(s) && s >= 0 && s < question.answers.length,
    )

  if (!valid) {
    throw new MigrationError(`invalid solution in "${question.question}"`)
  }

  const migrated: MigratedQuestion = {
    type: question.type ?? "single",
    question: question.question,
    answers: question.answers,
    solutions,
    cooldown: question.cooldown,
    time: question.time,
  }

  if (question.image) {
    migrated.media = { type: "image", url: migrateMediaUrl(question.image) }
  } else if (question.media) {
    migrated.media = {
      ...question.media,
      url: migrateMediaUrl(question.media.url),
    }
  }

  return migrated
}

export const migrateQuizz = (data: OldQuizz, id: string) => ({
  id,
  gameMode: data.gameMode ?? "quiz",
  subject: data.subject,
  questions: data.questions.map(migrateQuestion),
})

export const migrateResult = (data: OldResult, id: string) => ({
  id,
  gameMode: "quiz",
  subject: data.subject,
  date: data.date,
  players: [...(data.leaderboard ?? [])]
    .sort((a, b) => b.points - a.points)
    .map((player, index) => ({
      username: player.username,
      points: player.points,
      rank: index + 1,
    })),
  questions: [],
})

/** KEY='value': single quotes make compose read the value verbatim. */
const envLine = (key: string, value: string) => {
  if (/[\n\r']/u.test(value)) {
    throw new MigrationError(
      `${key} has a newline or a single quote; set it by hand`,
    )
  }

  return `${key}='${value}'`
}

const writeEnvFile = (from: string, file: string) => {
  const gameJson = path.join(from, "game.json")
  const password = fs.existsSync(gameJson)
    ? (readJson(gameJson) as { managerPassword?: unknown }).managerPassword
    : undefined

  if (
    typeof password !== "string" ||
    password === "" ||
    password === "PASSWORD"
  ) {
    throw new MigrationError(
      "game.json has no usable managerPassword; write MANAGER_PASSWORD by hand",
    )
  }

  if (fs.existsSync(file)) {
    throw new MigrationError(`${file} exists; refusing to overwrite`)
  }

  const env = [
    envLine("MANAGER_PASSWORD", password),
    envLine("JWT_SECRET", randomBytes(32).toString("hex")),
    "PUID=1000",
    "PGID=1000",
    "",
  ].join("\n")

  fs.writeFileSync(file, env, { mode: 0o600 })
  fs.chmodSync(file, 0o600)
}

export const migrate = ({ from, to, writeEnv, branding }: Args) => {
  if (!fs.existsSync(path.join(from, "quizz"))) {
    throw new MigrationError(`${from} has no quizz/ folder`)
  }

  if (fs.existsSync(to) && fs.readdirSync(to).length > 0) {
    throw new MigrationError(`${to} is not empty; refusing to overwrite`)
  }

  for (const dir of ["quizz", "media", path.join("results", LEGACY_RESULTS)]) {
    fs.mkdirSync(path.join(to, dir), { recursive: true })
  }

  const summary = { quizz: 0, questions: 0, media: 0, results: 0 }
  const copied = new Set<string>()
  const imagesDir = path.join(from, "images")

  // Media first, so every reference can be checked against what was copied
  if (fs.existsSync(imagesDir)) {
    for (const name of fs.readdirSync(imagesDir).sort()) {
      if (!MEDIA_NAME.test(name)) {
        throw new MigrationError(`images/${name}: not a valid media name`)
      }

      fs.copyFileSync(path.join(imagesDir, name), path.join(to, "media", name))
      copied.add(name)
      summary.media += 1
    }
  }

  for (const file of listJson(path.join(from, "quizz"))) {
    const id = file.replace(/\.json$/u, "")
    const quizz = migrateQuizz(
      readJson(path.join(from, "quizz", file)) as OldQuizz,
      id,
    )

    for (const question of quizz.questions) {
      const url = question.media?.url

      if (
        url?.startsWith(MEDIA_PREFIX) &&
        !copied.has(url.slice(MEDIA_PREFIX.length))
      ) {
        throw new MigrationError(`${file}: ${url} is missing from images/`)
      }
    }

    writeJson(path.join(to, "quizz", file), quizz)
    summary.quizz += 1
    summary.questions += quizz.questions.length
  }

  for (const file of listJson(path.join(from, "results"))) {
    const source = path.join(from, "results", file)
    const id = `legacy-${file.replace(/\.json$/u, "")}`

    fs.copyFileSync(source, path.join(to, "results", LEGACY_RESULTS, file))
    writeJson(
      path.join(to, "results", file),
      migrateResult(readJson(source) as OldResult, id),
    )
    summary.results += 1
  }

  if (branding) {
    fs.cpSync(BRANDING_TEMPLATE, path.join(to, "branding"), {
      recursive: true,
    })
  }

  if (writeEnv) {
    writeEnvFile(from, writeEnv)
  }

  return summary
}

const [, entry = ""] = process.argv
const isMain = path.resolve(entry) === fileURLToPath(import.meta.url)

if (isMain) {
  try {
    const args = parseArgs(process.argv.slice(2))
    const summary = migrate({
      ...args,
      from: path.resolve(args.from),
      to: path.resolve(args.to),
    })

    if (args.writeEnv) {
      console.log(
        `wrote ${args.writeEnv} (0600): MANAGER_PASSWORD, JWT_SECRET, PUID, PGID`,
      )
    }

    console.log(
      `migrated ${summary.quizz} quizz (${summary.questions} questions), ` +
        `${summary.media} media, ${summary.results} results -> ${args.to}`,
    )
  } catch (error) {
    console.error(
      `migrate-quizzmaster: ${error instanceof Error ? error.message : String(error)}`,
    )
    process.exit(1)
  }
}
