import { useQuery } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"
import { MonitorPlay, Users } from "lucide-react"
import { useTranslation } from "react-i18next"
import type { ActiveGame } from "@razzia/common/quizzmaster"
import { SkeletonRows } from "@razzia/web/components/Skeleton"
import { api, unwrap } from "@razzia/web/lib/api"

export const activeGamesQuery = {
  queryKey: ["games", "active"] as const,
  queryFn: async () => (await unwrap(api.games.$get())) as ActiveGame[],
  refetchInterval: 5000,
}

/** Every running game: jump to its controls or open its display. */
const ConfigActiveGames = () => {
  const { data, isPending } = useQuery(activeGamesQuery)
  const { t } = useTranslation()

  if (isPending) {
    return (
      <div className="space-y-2 p-0.5">
        <SkeletonRows className="h-12" />
      </div>
    )
  }

  if (!data?.length) {
    return (
      <p className="py-6 text-center text-muted-foreground">
        {t("quizzmaster:activeGames.empty")}
      </p>
    )
  }

  return (
    <ul className="min-h-0 flex-1 space-y-2 overflow-y-auto p-0.5">
      {data.map((game) => (
        <li
          key={game.gameId}
          className="flex items-center justify-between gap-2 rounded-lg border p-3"
        >
          <div className="min-w-0">
            <p className="truncate font-semibold">{game.subject}</p>
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <span className="font-mono">{game.inviteCode}</span>
              <Users className="size-3.5" />
              {game.players}
              <span>
                {t(
                  game.started
                    ? "quizzmaster:activeGames.started"
                    : "quizzmaster:activeGames.lobby",
                )}
              </span>
            </p>
          </div>
          <div className="flex shrink-0 gap-1">
            <Link
              to="/party/manager/$gameId"
              params={{ gameId: game.gameId }}
              className="rounded-md bg-primary px-3 py-1.5 text-sm font-bold text-white"
            >
              {t("quizzmaster:activeGames.control")}
            </Link>
            <a
              href={`/display?pin=${game.inviteCode}`}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={t("quizzmaster:display.open")}
              className="rounded-md bg-muted p-1.5 text-foreground hover:bg-accent"
            >
              <MonitorPlay className="size-5" />
            </a>
          </div>
        </li>
      ))}
    </ul>
  )
}

export default ConfigActiveGames
