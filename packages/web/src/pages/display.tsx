import { createFileRoute, useNavigate } from "@tanstack/react-router"
import { Maximize, Minimize, Users } from "lucide-react"
import { type SubmitEvent, useEffect, useState } from "react"
import toast from "react-hot-toast"
import { useTranslation } from "react-i18next"
import { z } from "zod"
import type { Status } from "@razzia/web/features/game/utils/createStatus"
import { EVENTS } from "@razzia/common/constants"
import { type LobbyPlayer, QM_EVENTS } from "@razzia/common/quizzmaster"
import { STATUS, type StatusDataMap } from "@razzia/common/types/game/status"
import Background from "@razzia/web/components/Background"
import Button from "@razzia/web/components/Button"
import Card from "@razzia/web/components/Card"
import GameBackground from "@razzia/web/components/GameBackground"
import PinInput from "@razzia/web/components/PinInput"
import {
  useEvent,
  useSocket,
} from "@razzia/web/features/game/contexts/socket-context"
import { useSocketConnection } from "@razzia/web/features/game/hooks/useSocketConnection"
import { useQuestionStore } from "@razzia/web/features/game/stores/question"
import {
  GAME_STATE_COMPONENTS_MANAGER,
  isKeyOf,
} from "@razzia/web/features/game/utils/constants"
import DisplayRoom from "@razzia/web/features/quizzmaster/components/DisplayRoom"
import { useFullscreen } from "@razzia/web/hooks/useFullscreen"

interface Joined {
  gameId: string
  inviteCode: string
  subject: string
  roster: LobbyPlayer[]
}

/**
 * Big-screen spectator mode: `/display?pin=XXXXXX` follows a game on a TV or
 * projector, with the manager's view of every screen and no controls.
 */
const DisplayPage = () => {
  const { pin } = Route.useSearch()
  const navigate = useNavigate()
  const { socket, isConnected } = useSocket()
  const { questionStates, setQuestionStates } = useQuestionStore()
  const { isFullscreen, toggle } = useFullscreen()
  const { t } = useTranslation()
  const [code, setCode] = useState(pin ?? "")
  const [joined, setJoined] = useState<Joined | null>(null)
  const [status, setStatus] = useState<Status<StatusDataMap> | null>(null)
  const [totalPlayers, setTotalPlayers] = useState(0)

  useSocketConnection()

  useEffect(() => {
    if (isConnected && pin) {
      socket.emit(QM_EVENTS.DISPLAY_JOIN, { inviteCode: pin })
    }
  }, [isConnected, pin, socket])

  useEvent(QM_EVENTS.DISPLAY_SUCCESS, (data) => {
    setJoined({
      gameId: data.gameId,
      inviteCode: data.inviteCode,
      subject: data.subject,
      roster: data.roster,
    })
    setStatus(data.status as Status<StatusDataMap>)
    setQuestionStates(data.currentQuestion)
  })

  useEvent(EVENTS.GAME.STATUS, (next) => {
    setStatus(next as Status<StatusDataMap>)
  })

  useEvent(EVENTS.GAME.UPDATE_QUESTION, setQuestionStates)
  useEvent(EVENTS.GAME.TOTAL_PLAYERS, setTotalPlayers)

  useEvent(EVENTS.GAME.RESET, (message) => {
    setJoined(null)
    setStatus(null)
    setQuestionStates(null)
    toast.error(t(message))
  })

  useEvent(EVENTS.GAME.ERROR_MESSAGE, (message) => {
    toast.error(t(message))
  })

  const handleJoin = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault()
    void navigate({ to: "/display", search: { pin: code.replace(/\s/gu, "") } })
  }

  if (!joined || !status) {
    return (
      <Background>
        <Card>
          <form onSubmit={handleJoin} className="flex flex-col">
            <p className="mb-2 text-lg font-semibold">
              {t("quizzmaster:display.pinLabel")}
            </p>
            <PinInput value={code} onChange={setCode} />
            <Button type="submit" className="mt-4" disabled={!isConnected}>
              {t("common:submit")}
            </Button>
          </form>
        </Card>
      </Background>
    )
  }

  const Component =
    status.name !== STATUS.SHOW_ROOM &&
    isKeyOf(GAME_STATE_COMPONENTS_MANAGER, status.name)
      ? GAME_STATE_COMPONENTS_MANAGER[status.name]
      : null

  return (
    <section className="relative flex min-h-dvh" data-testid="display">
      <GameBackground />
      <div className="z-10 flex w-full flex-1 flex-col justify-between">
        <div className="flex w-full justify-between p-4">
          {questionStates && (
            <div className="flex items-center rounded-md bg-white p-2 px-4 text-lg font-bold text-black">
              {`${questionStates.current} / ${questionStates.total}`}
            </div>
          )}
        </div>

        {status.name === STATUS.SHOW_ROOM ? (
          <DisplayRoom
            subject={joined.subject}
            inviteCode={joined.inviteCode}
            roster={joined.roster}
          />
        ) : (
          Component && <Component data={status.data as never} />
        )}

        <div className="z-50 flex items-stretch gap-3 p-4">
          {status.name !== STATUS.SHOW_ROOM && (
            <div className="flex items-center gap-3 rounded-lg bg-black/40 px-3 py-1.5 text-xl font-bold text-white drop-shadow-md">
              <span>{window.location.host}</span>
              <span className="h-5 w-px bg-white/40" />
              <span>{joined.inviteCode}</span>
            </div>
          )}
          <div className="ml-auto flex items-center gap-2 rounded-lg bg-black/40 px-3 py-1.5 text-xl font-bold text-white drop-shadow-md">
            <Users className="size-5" />
            {totalPlayers}
          </div>
          <button
            onClick={toggle}
            aria-label={t(
              isFullscreen ? "common:exitFullscreen" : "common:fullscreen",
            )}
            className="flex items-center justify-center rounded-lg bg-black/40 px-2.5 text-white drop-shadow-md hover:bg-black/60"
          >
            {isFullscreen ? (
              <Minimize className="size-5" />
            ) : (
              <Maximize className="size-5" />
            )}
          </button>
        </div>
      </div>
    </section>
  )
}

export const Route = createFileRoute("/display")({
  component: DisplayPage,
  validateSearch: z.object({ pin: z.coerce.string().optional() }),
})
