import type { CommonStatusDataMap } from "@rahoot/common/types/game/status"
import CricleCheck from "@rahoot/web/features/game/components/icons/CricleCheck"
import CricleXmark from "@rahoot/web/features/game/components/icons/CricleXmark"
import { usePlayerStore } from "@rahoot/web/features/game/stores/player"
import { ANSWERS_COLORS, SFX_RESULTS_SOUND } from "@rahoot/web/features/game/utils/constants"
import { useEffect } from "react"
import useSound from "use-sound"

type Props = {
  data: CommonStatusDataMap["SHOW_RESULT"]
}

const Result = ({
  data: { correct, message, points, myPoints, rank, aheadOfMe, correctAnswer, answers, streak },
}: Props) => {
  const player = usePlayerStore()

  const [sfxResults] = useSound(SFX_RESULTS_SOUND, {
    volume: 0.2,
  })

  useEffect(() => {
    player.updatePoints(myPoints)

    sfxResults()
  }, [sfxResults])

  return (
    <section className="anim-show relative mx-auto flex w-full max-w-7xl flex-1 flex-col items-center justify-center gap-3 px-4">
      {correct ? (
        <CricleCheck className="aspect-square max-h-40 w-full" />
      ) : (
        <CricleXmark className="aspect-square max-h-40 w-full" />
      )}

      <h2 className="text-4xl font-bold text-white drop-shadow-lg">{message}</h2>

      {streak >= 2 && correct && (
        <span className="rounded-full bg-orange-500/90 px-5 py-1 text-lg font-bold text-white drop-shadow-md">
          🔥 {streak}x putki!
        </span>
      )}

      {correct && (
        <span className="rounded bg-black/40 px-4 py-2 text-2xl font-bold text-white drop-shadow-lg">
          +{points} pts
        </span>
      )}

      <p className="text-lg font-bold text-white/80 drop-shadow-md">
        {`Sijoitus: #${rank}${aheadOfMe ? ` · ${aheadOfMe} edellä` : ""}`}
      </p>

      <div className="mt-2 flex flex-col items-center gap-2">
        <p className="text-sm font-semibold uppercase tracking-widest text-white/60">
          Oikea vastaus
        </p>
        <div className={`${ANSWERS_COLORS[correctAnswer]} rounded-lg px-6 py-3 text-white font-bold text-xl shadow-md`}>
          {answers[correctAnswer]}
        </div>
      </div>
    </section>
  )
}

export default Result
