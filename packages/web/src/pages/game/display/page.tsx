import GameWrapper from "@rahoot/web/features/game/components/GameWrapper"
import DisplayRoom from "@rahoot/web/features/game/components/states/DisplayRoom"
import {
  useEvent,
  useSocket,
} from "@rahoot/web/features/game/contexts/socketProvider"
import { useQuestionStore } from "@rahoot/web/features/game/stores/question"
import {
  GAME_STATE_COMPONENTS_MANAGER,
  isKeyOf,
} from "@rahoot/web/features/game/utils/constants"
import { STATUS } from "@rahoot/common/types/game/status"
import { useEffect, useState } from "react"
import toast from "react-hot-toast"

// Same as manager map but with DisplayRoom instead of Room (no kick/controls)
const DISPLAY_COMPONENTS = {
  ...GAME_STATE_COMPONENTS_MANAGER,
  [STATUS.SHOW_ROOM]: DisplayRoom,
}

type GameStatus = { name: string; data: object } | null

const DisplayPage = () => {
  const { socket, connect, isConnected } = useSocket()
  const { setQuestionStates } = useQuestionStore()

  const [inviteCode, setInviteCode] = useState(
    () => new URLSearchParams(window.location.search).get("pin") ?? "",
  )
  const [joined, setJoined] = useState(false)
  const [status, setStatus] = useState<GameStatus>(null)

  useEffect(() => {
    connect()
  }, [connect])

  // Auto-join if pin is in the URL
  useEffect(() => {
    if (isConnected && inviteCode && !joined) {
      socket?.emit("spectator:join", inviteCode)
    }
  }, [isConnected, inviteCode, joined, socket])

  useEvent("spectator:success", ({ status: initialStatus }) => {
    setJoined(true)
    if (initialStatus) setStatus(initialStatus as GameStatus)
  })

  useEvent("game:status", ({ name, data }) => {
    setStatus({ name, data })
  })

  useEvent("game:updateQuestion", ({ current, total }) => {
    setQuestionStates({ current, total })
  })

  useEvent("game:reset", (message) => {
    setJoined(false)
    setStatus(null)
    setQuestionStates(null)
    toast.error(message)
  })

  useEvent("game:errorMessage", (message) => {
    toast.error(message)
  })

  const CurrentComponent =
    status && isKeyOf(DISPLAY_COMPONENTS, status.name)
      ? DISPLAY_COMPONENTS[status.name]
      : null

  if (!joined) {
    return (
      <section className="relative flex min-h-dvh flex-col items-center justify-center bg-gradient-to-br from-[#1a2e1a] via-[#243d24] to-[#1a2e1a]">
        <div className="flex flex-col items-center gap-6">
          <h1 className="text-4xl font-extrabold text-white drop-shadow-lg">
            Luulikus maximus 🎂
          </h1>
          <p className="text-white/60">Näyttötila — syötä PIN-koodi</p>
          <div className="flex gap-2">
            <input
              autoFocus
              className="rounded-md border border-white/20 bg-white/10 px-4 py-3 text-center text-2xl font-bold tracking-widest text-white placeholder-white/30 focus:border-white/50 focus:outline-none"
              placeholder="PIN"
              value={inviteCode}
              onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
              onKeyDown={(e) => {
                if (e.key === "Enter" && inviteCode)
                  socket?.emit("spectator:join", inviteCode)
              }}
              maxLength={8}
            />
            <button
              onClick={() => socket?.emit("spectator:join", inviteCode)}
              disabled={!inviteCode || !isConnected}
              className="rounded-md bg-[#7d9e7a] px-6 py-3 font-bold text-white hover:bg-[#6a8a67] disabled:opacity-40"
            >
              Liity
            </button>
          </div>
        </div>
      </section>
    )
  }

  return (
    <GameWrapper statusName={status?.name as never} manager>
      {CurrentComponent && <CurrentComponent data={status!.data as never} />}
    </GameWrapper>
  )
}

export default DisplayPage
