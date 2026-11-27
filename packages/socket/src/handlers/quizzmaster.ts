import type { SocketContext } from "@razzia/socket/handlers/types"
import type Game from "@razzia/socket/services/game"
import { EVENTS } from "@razzia/common/constants"
import { QM_EVENTS } from "@razzia/common/quizzmaster"
import Registry from "@razzia/socket/services/registry"
import { getClientId } from "@razzia/socket/utils/socket"

/**
 * Cross-device control: a manager session (it holds the manager password)
 * may take over a game created from another device or browser. The caller
 * has already checked that the socket holds a manager session.
 */
export const takeOverManagerGame = (
  gameId: string,
  clientId: string,
): Game | undefined => {
  const game = Registry.getInstance().getGameById(gameId)

  if (!game) {
    return undefined
  }

  console.log(`Manager session took over game ${game.inviteCode}`)
  game.transferManager(clientId)

  return game
}

export const quizzmasterSocketHandlers = ({ socket }: SocketContext) => {
  const registry = Registry.getInstance()

  // Big-screen display: read-only, joined by PIN, no session role needed.
  socket.on(QM_EVENTS.DISPLAY_JOIN, ({ inviteCode }) => {
    const game = registry.getGameByInviteCode(inviteCode)

    if (!game) {
      socket.emit(EVENTS.GAME.ERROR_MESSAGE, "errors:game.notFound")

      return
    }

    game.addDisplay(socket)
  })

  // A player's lobby screen asks for the roster when it mounts.
  socket.on(QM_EVENTS.LOBBY_REQUEST, ({ gameId }) => {
    const game = registry.getPlayerGame(gameId, getClientId(socket))

    if (!game || game.started) {
      return
    }

    socket.emit(QM_EVENTS.LOBBY_ROSTER, game.roster())
  })
}
