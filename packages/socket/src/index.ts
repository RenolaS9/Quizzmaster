import { Server } from "@rahoot/common/types/game/socket"
import { inviteCodeValidator } from "@rahoot/common/validators/auth"
import Config from "@rahoot/socket/services/config"
import Game from "@rahoot/socket/services/game"
import Registry from "@rahoot/socket/services/registry"
import { withGame } from "@rahoot/socket/utils/game"
import fs from "fs"
import { resolve } from "path"
import { Server as ServerIO } from "socket.io"
import { v4 as uuidv4 } from "uuid"

const WS_PORT = 3001

const io: Server = new ServerIO({
  path: "/ws",
})
Config.init()

const registry = Registry.getInstance()

console.log(`Socket server running on port ${WS_PORT}`)
io.listen(WS_PORT)

io.on("connection", (socket) => {
  console.log(
    `A user connected: socketId: ${socket.id}, clientId: ${socket.handshake.auth.clientId}`,
  )

  socket.on("player:reconnect", ({ gameId }) => {
    const game = registry.getPlayerGame(gameId, socket.handshake.auth.clientId)

    if (game) {
      game.reconnect(socket)

      return
    }

    socket.emit("game:reset", "Game not found")
  })

  socket.on("manager:reconnect", ({ gameId, password }) => {
    // Primary: match by clientId (same browser/device)
    let game = registry.getManagerGame(gameId, socket.handshake.auth.clientId)

    // Fallback: match by password (different device / different clientId)
    if (!game && password) {
      try {
        const config = Config.game()
        if (password === config.managerPassword) {
          const foundGame = registry.getGameById(gameId)
          if (foundGame) {
            foundGame.reconnectAsManager(socket)
            return
          }
        }
      } catch {}
    }

    if (game) {
      game.reconnect(socket)
      return
    }

    socket.emit("game:reset", "Game expired")
  })

  socket.on("manager:auth", (password) => {
    try {
      const config = Config.game()

      if (config.managerPassword === "PASSWORD") {
        socket.emit("manager:errorMessage", "Manager password is not configured")

        return
      }

      if (password !== config.managerPassword) {
        socket.emit("manager:errorMessage", "Invalid password")

        return
      }

      socket.emit("manager:quizzList", Config.quizz())
      socket.emit("manager:activeGames", registry.getAllGames().map((g) => ({
        gameId: g.gameId,
        inviteCode: g.inviteCode,
        subject: g.quizz.subject,
        players: g.players.filter((p) => p.connected).length,
        started: g.started,
      })))
    } catch (error) {
      console.error("Failed to read game config:", error)
      socket.emit("manager:errorMessage", "Failed to read game config")
    }
  })

  socket.on("game:create", (quizzId) => {
    const quizzList = Config.quizz()
    const quizz = quizzList.find((q) => q.id === quizzId)

    if (!quizz) {
      socket.emit("game:errorMessage", "Quizz not found")

      return
    }

    const game = new Game(io, socket, quizz)
    registry.addGame(game)
  })

  socket.on("spectator:join", (inviteCode) => {
    const game = registry.getGameByInviteCode(inviteCode)

    if (!game) {
      socket.emit("game:errorMessage", "Game not found")
      return
    }

    socket.join(game.gameId)

    const status = game.started
      ? game.lastBroadcastStatus
      : { name: "SHOW_ROOM", data: { text: game.quizz.subject, inviteCode: game.inviteCode } }

    socket.emit("spectator:success", {
      gameId: game.gameId,
      inviteCode: game.inviteCode,
      status,
    })

    socket.emit("game:lobby", game.players
      .filter((p) => p.connected)
      .map((p) => ({ username: p.username, color: p.color })))
  })

  socket.on("game:requestLobby", () => {
    const game = registry.getGameByPlayerSocketId(socket.id)
    if (game) {
      socket.emit("game:lobby", game.players
        .filter((p) => p.connected)
        .map((p) => ({ username: p.username, color: p.color })))
    }
  })

  socket.on("player:join", (inviteCode) => {
    const result = inviteCodeValidator.safeParse(inviteCode)

    if (result.error) {
      socket.emit("game:errorMessage", result.error.issues[0].message)

      return
    }

    const game = registry.getGameByInviteCode(inviteCode)

    if (!game) {
      socket.emit("game:errorMessage", "Game not found")

      return
    }

    socket.emit("game:successRoom", game.gameId)
  })

  socket.on("player:login", ({ gameId, data }) =>
    withGame(gameId, socket, (game) => game.join(socket, data.username)),
  )

  socket.on("manager:kickPlayer", ({ gameId, playerId }) =>
    withGame(gameId, socket, (game) => game.kickPlayer(socket, playerId)),
  )

  socket.on("manager:startGame", ({ gameId }) =>
    withGame(gameId, socket, (game) => game.start(socket)),
  )

  socket.on("player:selectedAnswer", ({ gameId, data }) =>
    withGame(gameId, socket, (game) =>
      game.selectAnswer(socket, data.answerKey),
    ),
  )

  socket.on("manager:abortQuiz", ({ gameId }) =>
    withGame(gameId, socket, (game) => game.abortRound(socket)),
  )

  socket.on("manager:nextQuestion", ({ gameId }) =>
    withGame(gameId, socket, (game) => game.nextRound(socket)),
  )

  socket.on("manager:showLeaderboard", ({ gameId }) =>
    withGame(gameId, socket, (game) => game.showLeaderboard()),
  )

  socket.on("manager:getResults", () => {
    socket.emit("manager:results", Config.getResults())
  })

  socket.on("manager:getActiveGames", () => {
    const games = registry.getAllGames().map((g) => ({
      gameId: g.gameId,
      inviteCode: g.inviteCode,
      subject: g.quizz.subject,
      players: g.players.filter((p) => p.connected).length,
      started: g.started,
    }))
    socket.emit("manager:activeGames", games)
  })

  socket.on("manager:saveQuizz", ({ id, quizz }) => {
    Config.saveQuizz(id, quizz)
    socket.emit("manager:quizzList", Config.quizz())
  })

  socket.on("manager:deleteQuizz", ({ id }) => {
    Config.deleteQuizz(id)
    socket.emit("manager:quizzList", Config.quizz())
  })

  socket.on("manager:uploadImage", ({ filename, base64 }) => {
    try {
      const inContainerPath = process.env.CONFIG_PATH
      const dir = inContainerPath
        ? resolve(inContainerPath, "images")
        : resolve(process.cwd(), "../../config/images")

      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true })

      const ext = filename.split(".").pop()?.toLowerCase() ?? "jpg"
      const safe = ["jpg", "jpeg", "png", "gif", "webp", "avif"].includes(ext) ? ext : "jpg"
      const name = `${uuidv4()}.${safe}`
      const data = base64.replace(/^data:image\/[a-z]+;base64,/, "")
      fs.writeFileSync(resolve(dir, name), Buffer.from(data, "base64"))

      socket.emit("manager:imageUploaded", { url: `/images/${name}` })
    } catch (err) {
      console.error("Image upload failed:", err)
    }
  })

  socket.on("disconnect", () => {
    console.log(`A user disconnected : ${socket.id}`)

    const managerGame = registry.getGameByManagerSocketId(socket.id)

    if (managerGame) {
      managerGame.manager.connected = false
      registry.markGameAsEmpty(managerGame)

      // Give a 30-second grace period before resetting — another manager tab
      // may still be open (or the manager may quickly reconnect).
      managerGame.scheduleManagerReset(() => {
        if (managerGame.manager.connected) return
        console.log("Reset game (manager disconnected, no reconnect)")
        managerGame.abortCooldown()
        io.to(managerGame.gameId).emit("game:reset", "Manager disconnected")
        registry.removeGame(managerGame.gameId)
      })
    }

    const game = registry.getGameByPlayerSocketId(socket.id)

    if (!game) {
      return
    }

    const player = game.players.find((p) => p.id === socket.id)

    if (!player) {
      return
    }

    if (!game.started) {
      // Keep the player in the array so they can reconnect; just mark offline
      player.connected = false

      io.to(game.manager.id).emit("manager:removePlayer", player.id)
      io.to(game.gameId).emit("game:totalPlayers", game.players.filter((p) => p.connected).length)
      game.broadcastLobby()

      console.log(`Player ${player.username} left lobby (game ${game.gameId}), kept for reconnect`)

      return
    }

    player.connected = false
    io.to(game.gameId).emit("game:totalPlayers", game.players.length)
  })
})

process.on("SIGINT", () => {
  Registry.getInstance().cleanup()
  process.exit(0)
})

process.on("SIGTERM", () => {
  Registry.getInstance().cleanup()
  process.exit(0)
})
