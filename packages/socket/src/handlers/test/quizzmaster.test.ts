import type { AddressInfo } from "net"
import { createAdaptorServer } from "@hono/node-server"
import { StatusCodes } from "http-status-codes"
import { io as connect, type Socket as ClientSocket } from "socket.io-client"
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest"
import type { SessionRole } from "@razzia/common/types/auth"
import type {
  ClientToServerEvents,
  Server,
  ServerToClientEvents,
} from "@razzia/common/types/game/socket"
import { EVENTS, SESSION_ROLES } from "@razzia/common/constants"
import { QM_EVENTS } from "@razzia/common/quizzmaster"
import { STATUS } from "@razzia/common/types/game/status"
import { app, createSocketServer } from "@razzia/socket/app"
import { mintJoinTicket, mintToken } from "@razzia/socket/services/auth"
import Game from "@razzia/socket/services/game"
import Registry from "@razzia/socket/services/registry"
import { createQuestion, createQuizz } from "@razzia/socket/test/fixtures"

type Client = ClientSocket<ServerToClientEvents, ClientToServerEvents>

const server = createAdaptorServer({ fetch: app.fetch })
const io: Server = createSocketServer(server)
let url = ""
const clients: Client[] = []

const connectAs = async (
  clientId: string,
  role: SessionRole = SESSION_ROLES.PLAYER,
) => {
  const { token } = await mintToken(clientId, role)
  const client: Client = connect(url, {
    path: "/ws",
    auth: { token },
    transports: ["websocket"],
    forceNew: true,
  })

  clients.push(client)
  await new Promise<void>((resolve) => {
    client.once("connect", resolve)
  })

  return client
}

const waitFor = <E extends keyof ServerToClientEvents>(
  client: Client,
  event: E,
) =>
  new Promise<Parameters<ServerToClientEvents[E]>[0]>((resolve) => {
    // @ts-expect-error -- Generic event names are not narrowed by socket.io types
    client.once(event, resolve)
  })

const createGame = async (managerId = "manager") => {
  const game = new Game(io, managerId, createQuizz([createQuestion()]))

  Registry.getInstance().addGame(game)

  const manager = await connectAs(managerId, SESSION_ROLES.MANAGER)
  const reconnected = waitFor(manager, EVENTS.MANAGER.SUCCESS_RECONNECT)

  manager.emit(EVENTS.MANAGER.RECONNECT, { gameId: game.gameId })
  await reconnected

  return { game, manager }
}

const joinGame = async (game: Game, clientId: string, username: string) => {
  const player = await connectAs(clientId)
  const joined = waitFor(player, EVENTS.GAME.SUCCESS_JOIN)

  player.emit(EVENTS.PLAYER.LOGIN, {
    ticket: await mintJoinTicket(clientId, game.gameId, username),
  })
  await joined

  return player
}

beforeAll(async () => {
  await new Promise<void>((resolve) => {
    server.listen(0, resolve)
  })

  url = `http://localhost:${(server.address() as AddressInfo).port}`
})

afterEach(() => {
  clients.splice(0).forEach((client) => {
    client.disconnect()
  })
  Registry.getInstance()
    .getAllGames()
    .forEach((game) => {
      Registry.getInstance().removeGame(game.gameId)
    })
})

afterAll(async () => {
  await io.close()
})

describe("display socket", () => {
  it("joins by PIN and receives the lobby roster live", async () => {
    const { game } = await createGame()
    const display = await connectAs("tv")
    const success = waitFor(display, QM_EVENTS.DISPLAY_SUCCESS)

    display.emit(QM_EVENTS.DISPLAY_JOIN, { inviteCode: game.inviteCode })

    expect(await success).toMatchObject({
      gameId: game.gameId,
      status: { name: STATUS.SHOW_ROOM },
      roster: [],
    })

    const roster = waitFor(display, QM_EVENTS.LOBBY_ROSTER)

    await joinGame(game, "alice", "Alice")

    expect(await roster).toEqual([{ username: "Alice", connected: true }])
  })

  it("refuses an unknown PIN", async () => {
    const display = await connectAs("tv")
    const error = waitFor(display, EVENTS.GAME.ERROR_MESSAGE)

    display.emit(QM_EVENTS.DISPLAY_JOIN, { inviteCode: "000000x" })

    expect(await error).toBe("errors:game.notFound")
  })

  it("cannot control the game", async () => {
    const { game } = await createGame()
    const display = await connectAs("tv")
    const success = waitFor(display, QM_EVENTS.DISPLAY_SUCCESS)

    display.emit(QM_EVENTS.DISPLAY_JOIN, { inviteCode: game.inviteCode })
    await success

    const error = waitFor(display, EVENTS.GAME.ERROR_MESSAGE)

    display.emit(EVENTS.MANAGER.START_GAME, { gameId: game.gameId })

    expect(await error).toBe("errors:auth.unauthorized")
    expect(game.started).toBe(false)
  })
})

describe("lobby request", () => {
  it("answers a player of the game with the roster", async () => {
    const { game } = await createGame()
    const alice = await joinGame(game, "alice", "Alice")
    const roster = waitFor(alice, QM_EVENTS.LOBBY_ROSTER)

    alice.emit(QM_EVENTS.LOBBY_REQUEST, { gameId: game.gameId })

    expect(await roster).toEqual([{ username: "Alice", connected: true }])
  })
})

describe("manager takeover", () => {
  it("lets a manager session from another device control the game", async () => {
    const { game, manager } = await createGame("laptop")
    const kicked = waitFor(manager, EVENTS.GAME.RESET)
    const phone = await connectAs("phone", SESSION_ROLES.MANAGER)
    const success = waitFor(phone, EVENTS.MANAGER.SUCCESS_RECONNECT)

    phone.emit(EVENTS.MANAGER.RECONNECT, { gameId: game.gameId })

    expect(await success).toMatchObject({ gameId: game.gameId })
    expect(await kicked).toBe("errors:game.managerAlreadyConnected")
    expect(game.manager.clientId).toBe("phone")
  })

  it("still refuses a player session", async () => {
    const { game } = await createGame("laptop")
    const mallory = await connectAs("mallory")
    const reset = waitFor(mallory, EVENTS.GAME.RESET)

    mallory.emit(EVENTS.MANAGER.RECONNECT, { gameId: game.gameId })

    expect(await reset).toBe("errors:auth.unauthorized")
    expect(game.manager.clientId).toBe("laptop")
  })
})

describe("active games API", () => {
  const list = (token?: string) =>
    app.request("/api/games", {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    })

  it("lists running games for a manager", async () => {
    const { game } = await createGame()
    const { token } = await mintToken("manager", SESSION_ROLES.MANAGER)
    const response = await list(token)

    expect(response.status).toBe(StatusCodes.OK)
    expect(await response.json()).toEqual([
      {
        gameId: game.gameId,
        inviteCode: game.inviteCode,
        subject: "Test quizz",
        players: 0,
        started: false,
        managerConnected: true,
      },
    ])
  })

  it("is closed to players", async () => {
    const { token } = await mintToken("player", SESSION_ROLES.PLAYER)

    expect((await list(token)).status).toBe(StatusCodes.UNAUTHORIZED)
    expect((await list()).status).toBe(StatusCodes.UNAUTHORIZED)
  })
})
