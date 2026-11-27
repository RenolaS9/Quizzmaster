import { motion } from "motion/react"
import { useTranslation } from "react-i18next"
import type { Player } from "@razzia/common/types/game"

interface Props {
  leaderboard?: Array<Pick<Player, "username" | "points">>
  visible: boolean
}

/** Everyone below the podium, so nobody's score is left out at the end. */
const FinalStandings = ({ leaderboard, visible }: Props) => {
  const { t } = useTranslation()
  const rest = leaderboard?.slice(3) ?? []

  if (!visible || rest.length === 0) {
    return null
  }

  return (
    <ol
      aria-label={t("quizzmaster:podium.standings")}
      className="z-10 mx-auto max-h-[30vh] w-full max-w-xl space-y-1 overflow-y-auto px-4 pb-24"
    >
      {rest.map((player, index) => (
        <motion.li
          key={player.username}
          initial={{ opacity: 0, x: -40 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{
            delay: index * 0.12,
            type: "spring",
            stiffness: 300,
            damping: 25,
          }}
          className="flex items-center justify-between rounded-md bg-black/40 px-4 py-2 font-bold text-white"
        >
          <span>
            #{index + 4} {player.username}
          </span>
          <span>{player.points}</span>
        </motion.li>
      ))}
    </ol>
  )
}

export default FinalStandings
