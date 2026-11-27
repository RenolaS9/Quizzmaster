import { X } from "lucide-react"
import { useTranslation } from "react-i18next"
import type { GameResult } from "@razzia/common/types/game"

interface Props {
  result: GameResult
  onClose: () => void
}

/**
 * A result without per-question history (games played on the old
 * Quizzmaster fork, migrated): only the final standings exist.
 */
const ResultStandings = ({ result, onClose }: Props) => {
  const { t } = useTranslation()

  return (
    <>
      <div className="flex shrink-0 items-center gap-3 border-b-2 border-accent px-5 py-3">
        <h2 className="flex-1 truncate text-base font-bold text-foreground">
          {result.subject}
        </h2>
        <button
          onClick={onClose}
          title={t("common:close")}
          className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-accent-foreground"
        >
          <X className="size-5" />
        </button>
      </div>
      <p className="px-5 pt-3 text-sm text-muted-foreground">
        {t("quizzmaster:result.standingsOnly")}
      </p>
      <ol
        aria-label={t("quizzmaster:podium.standings")}
        className="min-h-0 flex-1 space-y-1 overflow-y-auto px-5 py-3"
      >
        {result.players.map((player) => (
          <li
            key={player.username}
            className="flex justify-between rounded-md bg-muted px-3 py-2 font-semibold text-foreground"
          >
            <span>
              #{player.rank} {player.username}
            </span>
            <span>{player.points}</span>
          </li>
        ))}
      </ol>
    </>
  )
}

export default ResultStandings
