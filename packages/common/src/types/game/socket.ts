import type {
  GameUpdateQuestion,
  Player,
  QuizzWithId,
} from "@rahoot/common/types/game"
import type { Status, StatusDataMap } from "@rahoot/common/types/game/status"
import { Server as ServerIO, Socket as SocketIO } from "socket.io"

export type ResultEntry = {
  gameId: string
  subject: string
  date: string
  leaderboard: Player[]
}

export type Server = ServerIO<ClientToServerEvents, ServerToClientEvents>
export type Socket = SocketIO<ClientToServerEvents, ServerToClientEvents>

export type Message<K extends keyof StatusDataMap = keyof StatusDataMap> = {
  gameId?: string
  status: K
  data: StatusDataMap[K]
}

export type MessageWithoutStatus<T = any> = {
  gameId?: string
  data: T
}

export type MessageGameId = {
  gameId?: string
}

export interface ServerToClientEvents {
  connect: () => void

  // Game events
  "game:status": (_data: { name: Status; data: StatusDataMap[Status] }) => void
  "game:successRoom": (_data: string) => void
  "game:successJoin": (_data: { gameId: string; color: string }) => void
  "game:totalPlayers": (_count: number) => void
  "game:lobby": (_players: { username: string; color: string }[]) => void
  "game:errorMessage": (_message: string) => void
  "game:startCooldown": () => void
  "game:cooldown": (_count: number) => void
  "game:reset": (_message: string) => void
  "game:updateQuestion": (_data: { current: number; total: number }) => void
  "game:playerAnswer": (_count: number) => void

  // Player events
  "player:successReconnect": (_data: {
    gameId: string
    status: { name: Status; data: StatusDataMap[Status] }
    player: { username: string; points: number; color: string }
    currentQuestion: GameUpdateQuestion
  }) => void
  "player:updateLeaderboard": (_data: { leaderboard: Player[] }) => void

  // Manager events
  "manager:successReconnect": (_data: {
    gameId: string
    status: { name: Status; data: StatusDataMap[Status] }
    players: Player[]
    currentQuestion: GameUpdateQuestion
  }) => void
  "manager:quizzList": (_quizzList: QuizzWithId[]) => void
  "manager:imageUploaded": (_data: { url: string }) => void
  "spectator:success": (_data: { gameId: string; inviteCode: string; status: { name: string; data: object } | null }) => void
  "manager:results": (_results: ResultEntry[]) => void
  "manager:activeGames": (_games: { gameId: string; inviteCode: string; subject: string; players: number; started: boolean }[]) => void
  "manager:gameCreated": (_data: { gameId: string; inviteCode: string }) => void
  "manager:statusUpdate": (_data: {
    status: Status
    data: StatusDataMap[Status]
  }) => void
  "manager:newPlayer": (_player: Player) => void
  "manager:removePlayer": (_playerId: string) => void
  "manager:errorMessage": (_message: string) => void
  "manager:playerKicked": (_playerId: string) => void
}

export interface ClientToServerEvents {
  // Manager actions
  "game:create": (_quizzId: string) => void
  "manager:getResults": () => void
  "manager:getActiveGames": () => void
  "manager:saveQuizz": (_data: { id: string; quizz: object }) => void
  "manager:deleteQuizz": (_data: { id: string }) => void
  "manager:uploadImage": (_data: { filename: string; base64: string }) => void
  "manager:auth": (_password: string) => void
  "manager:reconnect": (_message: { gameId: string; password?: string }) => void
  "manager:kickPlayer": (_message: { gameId: string; playerId: string }) => void
  "manager:startGame": (_message: MessageGameId) => void
  "manager:abortQuiz": (_message: MessageGameId) => void
  "manager:nextQuestion": (_message: MessageGameId) => void
  "manager:showLeaderboard": (_message: MessageGameId) => void

  // Player actions
  "player:join": (_inviteCode: string) => void
  "game:requestLobby": () => void
  "spectator:join": (_inviteCode: string) => void
  "player:login": (_message: MessageWithoutStatus<{ username: string }>) => void
  "player:reconnect": (_message: { gameId: string }) => void
  "player:selectedAnswer": (
    _message: MessageWithoutStatus<{ answerKey: number }>,
  ) => void

  // Common
  disconnect: () => void
}
