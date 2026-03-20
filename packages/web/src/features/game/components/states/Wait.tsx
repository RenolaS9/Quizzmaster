import type { PlayerStatusDataMap } from "@rahoot/common/types/game/status"
import Loader from "@rahoot/web/features/game/components/Loader"
import { useEvent, useSocket } from "@rahoot/web/features/game/contexts/socketProvider"
import { motion, AnimatePresence } from "motion/react"
import { useEffect, useState } from "react"

type Props = {
  data: PlayerStatusDataMap["WAIT"]
}

type LobbyPlayer = { username: string; color: string }

const Wait = ({ data: { text } }: Props) => {
  const { socket } = useSocket()
  const [players, setPlayers] = useState<LobbyPlayer[]>([])

  useEffect(() => {
    socket?.emit("game:requestLobby")
  }, [socket])

  useEvent("game:lobby", (roster) => {
    setPlayers(roster)
  })

  return (
    <section className="relative mx-auto flex w-full max-w-7xl flex-1 flex-col items-center justify-center px-4">
      <Loader className="h-20" />
      <h2 className="mt-4 text-center text-3xl font-bold text-white drop-shadow-lg md:text-4xl">
        {text}
      </h2>

      {players.length > 0 && (
        <div className="mt-8 w-full max-w-lg">
          <p className="mb-3 text-center text-sm font-semibold text-white/60 uppercase tracking-widest">
            Pelaajia paikalla — {players.length}
          </p>
          <div className="flex flex-wrap justify-center gap-2">
            <AnimatePresence>
              {players.map((p) => (
                <motion.div
                  key={p.username}
                  initial={{ scale: 0, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 0, opacity: 0 }}
                  transition={{ type: "spring", stiffness: 400, damping: 20 }}
                  className="flex items-center gap-2 rounded-full bg-white/15 px-4 py-2 font-bold text-white backdrop-blur-sm"
                >
                  <span
                    className="h-3 w-3 shrink-0 rounded-full"
                    style={{ backgroundColor: p.color }}
                  />
                  {p.username}
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        </div>
      )}
    </section>
  )
}

export default Wait
