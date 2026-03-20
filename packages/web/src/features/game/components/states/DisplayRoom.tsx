import { useEvent } from "@rahoot/web/features/game/contexts/socketProvider"
import { AnimatePresence, motion } from "motion/react"
import { useState } from "react"
import QRCode from "react-qr-code"

type Props = {
  data: { text: string; inviteCode?: string }
}

type LobbyPlayer = { username: string; color: string }

const DisplayRoom = ({ data: { text, inviteCode } }: Props) => {
  const [players, setPlayers] = useState<LobbyPlayer[]>([])
  const webUrl = window.location.origin

  useEvent("game:lobby", setPlayers)

  return (
    <section className="relative mx-auto flex w-full max-w-7xl flex-1 flex-col items-center justify-center gap-8 px-4">
      {/* Header */}
      <h2 className="text-4xl font-bold text-white drop-shadow-lg">{text}</h2>

      {/* Join info */}
      {inviteCode && (
        <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-stretch">
          <div className="flex flex-col items-center justify-center gap-1 rounded-md bg-white px-8 py-4 text-center">
            <p className="text-lg font-bold text-gray-600">Liity osoitteessa</p>
            <p className="text-xl font-extrabold text-gray-800 break-all">{webUrl}</p>
            <p className="mt-2 text-lg font-bold text-gray-600">PIN-koodi</p>
            <p className="text-6xl font-extrabold tracking-widest text-[#2d4a2d]">{inviteCode}</p>
          </div>
          <div className="flex shrink-0 items-center justify-center rounded-md bg-white p-3">
            <QRCode value={`${webUrl}?pin=${inviteCode}`} className="h-36 w-36" />
          </div>
        </div>
      )}

      {/* Player list */}
      <div className="w-full max-w-2xl">
        <p className="mb-3 text-center text-sm font-semibold uppercase tracking-widest text-white/50">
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
                className="flex items-center gap-2 rounded-full bg-white/15 px-5 py-2 text-lg font-bold text-white backdrop-blur-sm"
              >
                <span className="h-3 w-3 shrink-0 rounded-full" style={{ backgroundColor: p.color }} />
                {p.username}
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      </div>
    </section>
  )
}

export default DisplayRoom
