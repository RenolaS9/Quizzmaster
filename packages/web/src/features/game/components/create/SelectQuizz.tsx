import type { QuizzWithId } from "@rahoot/common/types/game"
import Button from "@rahoot/web/features/game/components/Button"
import { useEvent, useSocket } from "@rahoot/web/features/game/contexts/socketProvider"
import clsx from "clsx"
import { useEffect, useState } from "react"
import toast from "react-hot-toast"

type ActiveGame = {
  gameId: string
  inviteCode: string
  subject: string
  players: number
  started: boolean
}

type Props = {
  quizzList: QuizzWithId[]
  onSelect: (_id: string) => void
  onShowResults: () => void
  onEdit: (_quizz: QuizzWithId | null) => void
}

const SelectQuizz = ({ quizzList, onSelect, onShowResults, onEdit }: Props) => {
  const { socket } = useSocket()
  const [selected, setSelected] = useState<string | null>(null)
  const [activeGames, setActiveGames] = useState<ActiveGame[]>([])

  useEffect(() => {
    socket?.emit("manager:getActiveGames")
  }, [socket])

  useEvent("manager:activeGames", setActiveGames)

  const handleSelect = (id: string) => () => {
    setSelected(selected === id ? null : id)
  }

  const handleSubmit = () => {
    if (!selected) {
      toast.error("Please select a quizz")
      return
    }
    onSelect(selected)
  }

  const displayUrl = (inviteCode: string) =>
    `${window.location.origin}/display?pin=${inviteCode}`

  return (
    <div className="z-10 flex w-full max-w-md flex-col gap-4 rounded-md bg-white p-4 shadow-sm">

      {/* Active games */}
      {activeGames.length > 0 && (
        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-gray-400">
            Käynnissä olevat pelit
          </p>
          <div className="space-y-2">
            {activeGames.map((game) => (
              <div
                key={game.gameId}
                className="flex items-center justify-between rounded-md border border-[#7d9e7a]/30 bg-[#f5f0e8] px-3 py-2"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-[#2d4a2d]">{game.subject}</p>
                  <p className="text-xs text-gray-500">
                    {game.started ? "🎮 Käynnissä" : "⏳ Odottaa"} · {game.players} pelaajaa · PIN: {game.inviteCode}
                  </p>
                </div>
                <div className="ml-3 flex shrink-0 gap-1">
                  <a
                    href={`/party/manager/${game.gameId}`}
                    target="_blank"
                    rel="noreferrer"
                    className="rounded-md bg-[#2d4a2d] px-2 py-1 text-xs font-bold text-white hover:bg-[#1a2e1a]"
                    title="Ohjaa peliä"
                  >
                    🎮 Ohjaa
                  </a>
                  <a
                    href={displayUrl(game.inviteCode)}
                    target="_blank"
                    rel="noreferrer"
                    className="rounded-md bg-[#7d9e7a] px-2 py-1 text-xs font-bold text-white hover:bg-[#6a8a67]"
                    title="Avaa näyttötila"
                  >
                    🖥️ Näyttö
                  </a>
                </div>
              </div>
            ))}
          </div>
          <div className="my-3 border-t border-gray-100" />
        </div>
      )}

      {/* Quiz selector */}
      <div className="flex flex-col items-center justify-center">
        <div className="mb-2 flex w-full items-center justify-between">
          <h1 className="text-2xl font-bold">Valitse visa</h1>
          <button
            onClick={() => onEdit(null)}
            className="rounded-md bg-[#7d9e7a] px-3 py-1 text-sm font-bold text-white hover:bg-[#6a8a67]"
          >
            + Uusi visa
          </button>
        </div>
        <div className="w-full space-y-2">
          {quizzList.map((quizz) => (
            <div key={quizz.id} className="flex items-center gap-2">
              <button
                className={clsx(
                  "flex flex-1 items-center justify-between rounded-md p-3 outline outline-gray-300",
                )}
                onClick={handleSelect(quizz.id)}
              >
                <span className="text-left">{quizz.subject}</span>
                <div
                  className={clsx(
                    "h-5 w-5 shrink-0 rounded outline outline-offset-3 outline-gray-300",
                    selected === quizz.id && "bg-primary border-primary/80 shadow-inset",
                  )}
                />
              </button>
              <button
                onClick={() => onEdit(quizz)}
                className="rounded-md p-2 text-gray-400 hover:bg-gray-100 hover:text-gray-700"
                title="Muokkaa"
              >
                ✏️
              </button>
            </div>
          ))}
        </div>
      </div>

      <Button onClick={handleSubmit}>Aloita peli</Button>
      <button
        onClick={onShowResults}
        className="text-center text-sm font-semibold text-[#7d9e7a] hover:underline"
      >
        Aiemmat tulokset →
      </button>
    </div>
  )
}

export default SelectQuizz
