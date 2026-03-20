import type { ResultEntry } from "@rahoot/common/types/game/socket"
import Button from "@rahoot/web/features/game/components/Button"
import {
  useEvent,
  useSocket,
} from "@rahoot/web/features/game/contexts/socketProvider"
import { useEffect, useState } from "react"

type Props = {
  onBack: () => void
}

const Results = ({ onBack }: Props) => {
  const { socket } = useSocket()
  const [results, setResults] = useState<ResultEntry[]>([])
  const [expanded, setExpanded] = useState<string | null>(null)

  useEffect(() => {
    socket?.emit("manager:getResults")
  }, [socket])

  useEvent("manager:results", (data) => {
    setResults(data)
  })

  const formatDate = (iso: string) => {
    const d = new Date(iso)
    return d.toLocaleDateString("fi-FI", {
      day: "numeric",
      month: "long",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    })
  }

  return (
    <div className="z-10 flex w-full max-w-md flex-col gap-4 rounded-md bg-white p-4 shadow-sm">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Aiemmat tulokset</h1>
        <button
          onClick={onBack}
          className="text-sm font-semibold text-[#7d9e7a] hover:underline"
        >
          ← Takaisin
        </button>
      </div>

      {results.length === 0 ? (
        <p className="text-center text-gray-500 py-6">Ei tallennettuja tuloksia.</p>
      ) : (
        <div className="space-y-3">
          {results.map((result) => (
            <div key={result.gameId} className="rounded-md border border-gray-200 overflow-hidden">
              <button
                className="w-full flex items-center justify-between px-4 py-3 text-left hover:bg-gray-50"
                onClick={() =>
                  setExpanded(expanded === result.gameId ? null : result.gameId)
                }
              >
                <div>
                  <p className="font-bold text-gray-800">{result.subject}</p>
                  <p className="text-xs text-gray-400">{formatDate(result.date)}</p>
                </div>
                <span className="text-gray-400">{expanded === result.gameId ? "▲" : "▼"}</span>
              </button>

              {expanded === result.gameId && (
                <div className="divide-y divide-gray-100 bg-gray-50">
                  {result.leaderboard.map((player, i) => (
                    <div key={player.id} className="flex items-center justify-between px-4 py-2">
                      <span className="font-semibold text-gray-700">
                        {i === 0 ? "🥇" : i === 1 ? "🥈" : i === 2 ? "🥉" : `#${i + 1}`}{" "}
                        {player.username}
                      </span>
                      <span className="text-[#c9a84c] font-bold">{player.points} pts</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <Button onClick={onBack}>Takaisin</Button>
    </div>
  )
}

export default Results
