import type { CommonStatusDataMap } from "@rahoot/common/types/game/status"
import { SFX_SHOW_SOUND } from "@rahoot/web/features/game/utils/constants"
import { useEffect } from "react"
import useSound from "use-sound"

type Props = {
  data: CommonStatusDataMap["SHOW_QUESTION"]
}

// Cycle through these styles for detected category badges
const BADGE_STYLES = [
  "bg-[#7d9e7a] text-white",
  "bg-[#c9a84c] text-[#1a2e1a]",
  "bg-[#f5f0e8] text-[#2d4a2d]",
  "bg-[#4a7c59] text-white",
  "bg-[#e8d5a3] text-[#2d4a2d]",
  "bg-white/20 text-white",
]

// Simple hash so same category always gets same color
const categoryStyle = (label: string) => {
  let hash = 0
  for (let i = 0; i < label.length; i++) hash = (hash * 31 + label.charCodeAt(i)) | 0
  return BADGE_STYLES[Math.abs(hash) % BADGE_STYLES.length]
}

// Detect any ALL-CAPS (including ÄÖÅ) prefix before ": "
const CATEGORY_RE = /^([A-ZÄÖÅ][A-ZÄÖÅ\s]{1,}): (.+)$/s

const parseQuestion = (raw: string) => {
  const match = raw.match(CATEGORY_RE)
  if (!match) return { category: null, displayQuestion: raw }
  return {
    category: { label: match[1], className: categoryStyle(match[1]) },
    displayQuestion: match[2],
  }
}

const Question = ({ data: { question, image, cooldown } }: Props) => {
  const [sfxShow] = useSound(SFX_SHOW_SOUND, { volume: 0.5 })
  const { category, displayQuestion } = parseQuestion(question)

  useEffect(() => {
    sfxShow()
  }, [sfxShow])

  return (
    <section className="relative mx-auto flex h-full w-full max-w-7xl flex-1 flex-col items-center px-4">
      <div className="flex flex-1 flex-col items-center justify-center gap-5">
        {category && (
          <span className={`rounded-full px-5 py-1 text-sm font-bold uppercase tracking-widest shadow-md ${category.className}`}>
            {category.label}
          </span>
        )}
        <h2 className="anim-show text-center text-3xl font-bold text-white drop-shadow-lg md:text-4xl lg:text-5xl">
          {displayQuestion}
        </h2>

        {Boolean(image) && (
          <img
            alt={question}
            src={image}
            className="max-h-60 w-auto rounded-md sm:max-h-100"
          />
        )}
      </div>
      <div
        className="bg-primary mb-20 h-4 self-start justify-self-end rounded-full"
        style={{ animation: `progressBar ${cooldown}s linear forwards` }}
      ></div>
    </section>
  )
}

export default Question
