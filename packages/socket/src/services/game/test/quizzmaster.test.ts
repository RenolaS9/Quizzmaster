import fs from "fs"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import type { Question, Quizz } from "@razzia/common/types/game"
import { EVENTS } from "@razzia/common/constants"
import { displayRoom, QM_EVENTS, streakBonus } from "@razzia/common/quizzmaster"
import { STATUS } from "@razzia/common/types/game/status"
import { getPath } from "@razzia/socket/services/config"
import Game from "@razzia/socket/services/game"
import { correctAnswerLabels } from "@razzia/socket/services/game/quizzmaster"
import { scoreQuestion } from "@razzia/socket/services/scoring/round"
import { createFakeIo } from "@razzia/socket/test/fake-io"
import {
  createEstimationQuestion,
  createPlayer,
  createQuestion,
  createQuizz,
} from "@razzia/socket/test/fixtures"

const FIRST_QUESTION_DELAY_MS = 8000
const NEXT_QUESTION_DELAY_MS = 2000
const MANAGER = "manager"

const setup = (quizz: Quizz, players = ["Alice", "Bob"]) => {
  const fake = createFakeIo()
  const game = new Game(fake.io, MANAGER, quizz)
  const manager = fake.createSocket(MANAGER)

  game.reconnect(manager)

  const sockets = players.map((username) => {
    const socket = fake.createSocket(username.toLowerCase())

    game.join(socket, username)

    return socket
  })

  const status = (room: string) => fake.lastStatus(room)

  const reachAnswers = async (question: Question, first = true) => {
    await vi.advanceTimersByTimeAsync(
      (first ? FIRST_QUESTION_DELAY_MS : NEXT_QUESTION_DELAY_MS) +
        question.cooldown * 1000,
    )

    expect(status(game.gameId)?.name).toBe(STATUS.SELECT_ANSWER)
  }

  const start = async () => {
    void game.start(manager)
    await reachAnswers(quizz.questions[0])
  }

  return { ...fake, game, manager, sockets, status, start, reachAnswers }
}

beforeEach(() => {
  fs.rmSync(getPath("results"), { recursive: true, force: true })
  vi.useFakeTimers()
})

afterEach(() => {
  vi.useRealTimers()
})

describe("streak bonus", () => {
  it("follows the old fork's rule: (streak - 1) * 50 from two in a row", () => {
    expect([0, 1, 2, 3, 5].map((s) => streakBonus(s))).toEqual([
      0, 0, 50, 100, 200,
    ])
  })

  it("is switched off with a step of 0 (STREAK_BONUS_POINTS=0)", () => {
    expect(streakBonus(5, 0)).toBe(0)
    expect(streakBonus(3, 10)).toBe(20)
  })

  it("adds the bonus to a correct answer that extends a streak", () => {
    const player = createPlayer({ id: "alice", streak: 2 })
    const [scored] = scoreQuestion(
      createQuestion({ solutions: [0] }),
      [player],
      [{ playerId: "alice", answerIds: [0], points: 500 }],
    )

    expect(scored).toMatchObject({ streak: 3, lastPoints: 600, points: 600 })
  })

  it("gives no bonus on the first correct answer or a wrong one", () => {
    const first = createPlayer({ id: "alice", streak: 0 })
    const wrong = createPlayer({ id: "bob", streak: 4, points: 1000 })
    const scored = scoreQuestion(
      createQuestion({ solutions: [0] }),
      [first, wrong],
      [
        { playerId: "alice", answerIds: [0], points: 500 },
        { playerId: "bob", answerIds: [1], points: 500 },
      ],
    )

    expect(scored.find((p) => p.id === "alice")?.lastPoints).toBe(500)
    expect(scored.find((p) => p.id === "bob")).toMatchObject({
      lastCorrect: false,
      points: 1000,
      streak: 0,
    })
  })
})

describe("player result extras", () => {
  it("sends the streak and the right answer to each player", async () => {
    const questions = [
      createQuestion({ solutions: [2] }),
      createQuestion({ solutions: [2] }),
    ]
    const { game, sockets, status, start, reachAnswers } = setup(
      createQuizz(questions),
    )
    const [alice, bob] = sockets

    await start()
    game.selectAnswer(alice, [2])
    game.selectAnswer(bob, [0])
    await vi.advanceTimersByTimeAsync(1000)

    expect(status("alice")?.data).toMatchObject({
      correct: true,
      streak: 1,
      correctAnswers: ["C"],
    })
    expect(status("bob")?.data).toMatchObject({
      correct: false,
      streak: 0,
      correctAnswers: ["C"],
    })

    game.advance()
    game.advance()
    await reachAnswers(questions[1], false)
    game.selectAnswer(alice, [2])
    game.selectAnswer(bob, [2])
    await vi.advanceTimersByTimeAsync(1000)

    expect(status("alice")?.data).toMatchObject({ correct: true, streak: 2 })
    expect(status("bob")?.data).toMatchObject({ correct: true, streak: 1 })
  })

  it("labels the right answer of an estimation question with its value", () => {
    expect(correctAnswerLabels(createEstimationQuestion())).toEqual(["50"])
  })
})

describe("full final leaderboard", () => {
  it("sends every player's final score, not only the top 3", async () => {
    const question = createQuestion({ solutions: [0] })
    const { game, sockets, status, start } = setup(createQuizz([question]), [
      "Alice",
      "Bob",
      "Carol",
      "Dave",
    ])

    await start()
    game.selectAnswer(sockets[0], [0])
    await vi.advanceTimersByTimeAsync(question.time * 1000)
    game.advance()

    const finished = status(MANAGER)
    const leaderboard = finished?.data.leaderboard as
      | Array<{ username: string; points: number }>
      | undefined

    expect(finished?.name).toBe(STATUS.FINISHED)
    expect(finished?.data.top).toHaveLength(3)
    expect(leaderboard?.map((p) => p.username)).toEqual([
      "Alice",
      "Bob",
      "Carol",
      "Dave",
    ])
    expect(leaderboard?.at(0)?.points).toBeGreaterThan(0)
  })
})

describe("lobby roster", () => {
  it("broadcasts the roster to the game room without session ids", () => {
    const { game, events } = setup(createQuizz([createQuestion()]))
    const rosters = events(game.gameId, QM_EVENTS.LOBBY_ROSTER)

    expect(rosters.at(0)?.data).toEqual([
      { username: "Alice", connected: true },
    ])
    expect(game.roster()).toEqual([
      { username: "Alice", connected: true },
      { username: "Bob", connected: true },
    ])
  })

  it("stops sending the roster once the game started", async () => {
    const { game, events, start } = setup(createQuizz([createQuestion()]))

    await start()
    const before = events(game.gameId, QM_EVENTS.LOBBY_ROSTER).length

    game.setPlayerDisconnected("bob")
    await vi.advanceTimersByTimeAsync(1000)

    expect(events(game.gameId, QM_EVENTS.LOBBY_ROSTER)).toHaveLength(before)
  })
})

describe("display mode", () => {
  it("greets a display with the lobby and the roster", () => {
    const { game, createSocket, lastEvent } = setup(
      createQuizz([createQuestion()]),
    )
    const display = createSocket("display", "display-client")

    game.addDisplay(display)

    expect(lastEvent("display", QM_EVENTS.DISPLAY_SUCCESS)?.data).toEqual({
      gameId: game.gameId,
      inviteCode: game.inviteCode,
      subject: "Test quizz",
      status: {
        name: STATUS.SHOW_ROOM,
        data: { text: "game:waitingForPlayers", inviteCode: game.inviteCode },
      },
      currentQuestion: null,
      roster: [
        { username: "Alice", connected: true },
        { username: "Bob", connected: true },
      ],
    })
  })

  it("mirrors the manager's screens to the display room", async () => {
    const questions = [createQuestion(), createQuestion()]
    const { game, sockets, events, start } = setup(createQuizz(questions))
    const room = displayRoom(game.gameId)

    await start()
    game.selectAnswer(sockets[0], [0])
    game.selectAnswer(sockets[1], [1])
    await vi.advanceTimersByTimeAsync(1000)
    game.advance()

    const mirrored = events(room, EVENTS.GAME.STATUS).map(
      (e) => e.data as { name: string },
    )

    expect(mirrored.map((s) => s.name)).toEqual([
      STATUS.SHOW_RESPONSES,
      STATUS.SHOW_LEADERBOARD,
    ])
    expect(JSON.stringify(mirrored)).not.toContain("clientId")
  })

  it("starts a late display on the manager's current screen", async () => {
    const question = createQuestion()
    const { game, sockets, createSocket, lastEvent, start } = setup(
      createQuizz([question]),
    )

    await start()
    game.selectAnswer(sockets[0], [0])
    game.selectAnswer(sockets[1], [0])
    await vi.advanceTimersByTimeAsync(1000)

    const display = createSocket("late", "late-client")

    game.addDisplay(display)

    expect(lastEvent("late", QM_EVENTS.DISPLAY_SUCCESS)?.data).toMatchObject({
      status: { name: STATUS.SHOW_RESPONSES },
      currentQuestion: { current: 1, total: 1 },
    })
  })
})

describe("manager takeover", () => {
  it("lets another manager session take the game over", () => {
    const { game, createSocket, lastEvent } = setup(
      createQuizz([createQuestion()]),
    )

    game.transferManager("other-device")
    game.reconnect(createSocket("tablet", "other-device"))

    expect(game.manager).toMatchObject({
      clientId: "other-device",
      id: "tablet",
      connected: true,
    })
    expect(
      lastEvent("tablet", EVENTS.MANAGER.SUCCESS_RECONNECT)?.data,
    ).toMatchObject({ gameId: game.gameId })
  })
})
