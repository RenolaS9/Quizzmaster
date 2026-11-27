import { useTranslation } from "react-i18next"
import { streakMessageKey } from "@razzia/web/features/quizzmaster/utils"

interface Props {
  correct: boolean
  streak?: number
  correctAnswers?: string[]
}

/** Streak badge and the right answer, under the player's result. */
const ResultExtras = ({ correct, streak = 0, correctAnswers }: Props) => {
  const { t } = useTranslation()
  const streakKey = streakMessageKey(correct, streak)

  return (
    <>
      {streakKey && (
        <span className="mt-3 rounded-full bg-orange-500/90 px-5 py-1 text-lg font-bold text-white drop-shadow-md">
          {t(streakKey, { n: streak })}
        </span>
      )}

      {correctAnswers && correctAnswers.length > 0 && (
        <div className="mt-4 flex flex-col items-center gap-2">
          <p className="text-sm font-semibold tracking-widest text-white/70 uppercase">
            {t("quizzmaster:result.correctAnswer")}
          </p>
          <div className="flex flex-wrap justify-center gap-2">
            {correctAnswers.map((answer) => (
              <span
                key={answer}
                className="rounded-lg bg-correct px-6 py-3 text-xl font-bold text-white shadow-md"
              >
                {answer}
              </span>
            ))}
          </div>
        </div>
      )}
    </>
  )
}

export default ResultExtras
