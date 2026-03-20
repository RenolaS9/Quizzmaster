import GameWrapper from "@rahoot/web/features/game/components/GameWrapper"
import {
  useEvent,
  useSocket,
} from "@rahoot/web/features/game/contexts/socketProvider"
import { useManagerStore } from "@rahoot/web/features/game/stores/manager"
import { useQuestionStore } from "@rahoot/web/features/game/stores/question"
import {
  GAME_STATE_COMPONENTS_MANAGER,
  MANAGER_SKIP_EVENTS,
  isKeyOf,
} from "@rahoot/web/features/game/utils/constants"
import toast from "react-hot-toast"
import { useEffect } from "react"
import { useNavigate, useParams } from "react-router"

const ManagerGamePage = () => {
  const navigate = useNavigate()
  const { gameId: gameIdParam }: { gameId?: string } = useParams()
  const { socket, connect } = useSocket()
  const { gameId, status, setGameId, setStatus, setPlayers, reset } =
    useManagerStore()
  const { setQuestionStates } = useQuestionStore()

  // Emit manager:reconnect on connect (or immediately if already connected).
  // This covers: fresh tab, same-tab navigation, and socket auto-reconnect.
  useEffect(() => {
    if (!gameIdParam) return
    connect()
    const password = localStorage.getItem("manager:password") ?? undefined
    const emit = () => socket?.emit("manager:reconnect", { gameId: gameIdParam, password })
    socket?.on("connect", emit)
    if (socket?.connected) emit()
    return () => { socket?.off("connect", emit) }
  }, [socket, connect, gameIdParam])

  useEvent("game:status", ({ name, data }) => {
    if (name in GAME_STATE_COMPONENTS_MANAGER) {
      setStatus(name, data)
    }
  })

  useEvent(
    "manager:successReconnect",
    ({ gameId, status, players, currentQuestion }) => {
      setGameId(gameId)
      setStatus(status.name, status.data)
      setPlayers(players)
      setQuestionStates(currentQuestion)
    },
  )

  useEvent("game:reset", (message) => {
    navigate("/manager")
    reset()
    setQuestionStates(null)
    toast.error(message)
  })

  const handleSkip = () => {
    if (!gameId || !status) {
      return
    }

    if (isKeyOf(MANAGER_SKIP_EVENTS, status.name)) {
      socket?.emit(MANAGER_SKIP_EVENTS[status.name], { gameId })
    }
  }

  const CurrentComponent =
    status && isKeyOf(GAME_STATE_COMPONENTS_MANAGER, status.name)
      ? GAME_STATE_COMPONENTS_MANAGER[status.name]
      : null

  return (
    <GameWrapper statusName={status?.name} onNext={handleSkip} manager>
      {CurrentComponent && <CurrentComponent data={status!.data as never} />}
    </GameWrapper>
  )
}

export default ManagerGamePage
