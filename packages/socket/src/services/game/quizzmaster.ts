import type { ActiveGame, LobbyPlayer } from "@razzia/common/quizzmaster"
import type { Player, Question } from "@razzia/common/types/game"
import { QUESTION_TYPES } from "@razzia/common/constants"
import Registry from "@razzia/socket/services/registry"

/** The labels of the right answers, shown on the player's result screen. */
export const correctAnswerLabels = (question: Question): string[] => {
  const solutions = question.solutions ?? []

  if (question.type === QUESTION_TYPES.ESTIMATION) {
    return solutions.map(String)
  }

  return solutions
    .map((index) => question.answers[index])
    .filter((label): label is string => typeof label === "string")
}

/** The public lobby roster: names only, never the session ids. */
export const toRoster = (players: Player[]): LobbyPlayer[] =>
  players.map(({ username, connected }) => ({ username, connected }))

/** Every game running on this server, for the manager dashboard. */
export const listActiveGames = (): ActiveGame[] =>
  Registry.getInstance()
    .getAllGames()
    .map((game) => ({
      gameId: game.gameId,
      inviteCode: game.inviteCode,
      subject: game.subject,
      players: game.players.filter((p) => p.connected).length,
      started: game.started,
      managerConnected: game.manager.connected,
    }))
