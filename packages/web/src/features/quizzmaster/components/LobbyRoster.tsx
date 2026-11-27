import { AnimatePresence, motion } from "motion/react"
import { useEffect, useState } from "react"
import { useTranslation } from "react-i18next"
import { type LobbyPlayer, QM_EVENTS } from "@razzia/common/quizzmaster"
import {
  useEvent,
  useSocket,
} from "@razzia/web/features/game/contexts/socket-context"

interface Props {
  /** Ask the server for the roster on mount (players). Displays get it pushed. */
  gameId?: string | null
  initial?: LobbyPlayer[]
  large?: boolean
  /** The viewer's own name, left out of the list (it is in the footer). */
  self?: string
}

/** Who is already in the lobby, updated live. */
const LobbyRoster = ({ gameId, initial = [], large, self }: Props) => {
  const { socket, isConnected } = useSocket()
  const [roster, setRoster] = useState<LobbyPlayer[]>(initial)
  const { t } = useTranslation()

  useEffect(() => {
    if (gameId && isConnected) {
      socket.emit(QM_EVENTS.LOBBY_REQUEST, { gameId })
    }
  }, [gameId, isConnected, socket])

  useEvent(QM_EVENTS.LOBBY_ROSTER, setRoster)

  const present = roster.filter((player) => player.connected)

  return (
    <div className="mt-8 w-full max-w-2xl px-4">
      <p className="mb-3 text-center text-sm font-semibold tracking-widest text-white/70 uppercase">
        {t("quizzmaster:lobby.present", { n: present.length })}
      </p>
      <ul
        aria-label={t("quizzmaster:lobby.roster")}
        className="flex flex-wrap justify-center gap-2"
      >
        <AnimatePresence>
          {present
            .filter((player) => player.username !== self)
            .map((player) => (
              <motion.li
                key={player.username}
                initial={{ scale: 0, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0, opacity: 0 }}
                transition={{ type: "spring", stiffness: 400, damping: 20 }}
                className={
                  large
                    ? "rounded-xl bg-primary px-5 py-3 text-3xl font-bold text-white drop-shadow-sm"
                    : "rounded-full bg-white/20 px-4 py-2 font-bold text-white backdrop-blur-sm"
                }
              >
                {player.username}
              </motion.li>
            ))}
        </AnimatePresence>
      </ul>
    </div>
  )
}

export default LobbyRoster
