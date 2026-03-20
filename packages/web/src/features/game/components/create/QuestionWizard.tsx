import type { Quizz } from "@rahoot/common/types/game"
import { AnimatePresence, motion } from "motion/react"
import { useRef, useState } from "react"

type Question = Quizz["questions"][number]

const CATEGORY_RE = /^([A-ZÄÖÅ][A-ZÄÖÅ\s]{1,}): /

const extractCategory = (q: string) => q.match(CATEGORY_RE)?.[1] ?? null
const stripCategory = (q: string) => q.replace(CATEGORY_RE, "")

const BADGE_STYLES = [
  "bg-[#7d9e7a] text-white",
  "bg-[#c9a84c] text-[#1a2e1a]",
  "bg-[#f5f0e8] text-[#2d4a2d] border border-gray-200",
  "bg-[#4a7c59] text-white",
  "bg-[#e8d5a3] text-[#2d4a2d]",
]
const categoryStyle = (label: string) => {
  let hash = 0
  for (let i = 0; i < label.length; i++) hash = (hash * 31 + label.charCodeAt(i)) | 0
  return BADGE_STYLES[Math.abs(hash) % BADGE_STYLES.length]
}

const ANSWER_BG = ["bg-red-500", "bg-blue-500", "bg-yellow-400", "bg-green-500"]
const ANSWER_LABELS = ["A", "B", "C", "D"]

const STEPS = [
  { icon: "💬", label: "Kysymys" },
  { icon: "🖼️", label: "Kuva" },
  { icon: "✅", label: "Vastaukset" },
  { icon: "⏱️", label: "Ajoitus" },
]

type Props = {
  question: Question
  onChange: (patch: Partial<Question>) => void
  usedCategories: string[]
  onUploadImage: (file: File) => void
  uploading: boolean
  canRemove: boolean
  canMoveUp: boolean
  canMoveDown: boolean
  onRemove: () => void
  onMoveUp: () => void
  onMoveDown: () => void
}

export const QuestionWizard = ({
  question,
  onChange,
  usedCategories,
  onUploadImage,
  uploading,
  canRemove,
  canMoveUp,
  canMoveDown,
  onRemove,
  onMoveUp,
  onMoveDown,
}: Props) => {
  const [step, setStep] = useState(0)
  const [dir, setDir] = useState(1)
  const [newCat, setNewCat] = useState("")
  const fileRef = useRef<HTMLInputElement>(null)

  const selectedCategory = extractCategory(question.question)
  const questionText = stripCategory(question.question)

  const setCategory = (cat: string | null) => {
    onChange({ question: cat ? `${cat}: ${questionText}` : questionText })
  }

  const setQuestionText = (text: string) => {
    onChange({ question: selectedCategory ? `${selectedCategory}: ${text}` : text })
  }

  const applyNewCat = () => {
    const cat = newCat.trim()
    if (!cat) return
    setCategory(cat)
    setNewCat("")
  }

  const updateAnswer = (aIdx: number, value: string) => {
    const answers = [...question.answers]
    answers[aIdx] = value
    onChange({ answers })
  }

  const addAnswer = () => {
    if (question.answers.length >= 4) return
    onChange({ answers: [...question.answers, ""] })
  }

  const removeAnswer = (aIdx: number) => {
    if (question.answers.length <= 2) return
    const answers = question.answers.filter((_, i) => i !== aIdx)
    const solution = question.solution >= answers.length ? answers.length - 1 : question.solution
    onChange({ answers, solution })
  }

  const go = (next: number) => {
    setDir(next > step ? 1 : -1)
    setStep(next)
  }

  const canGoNext = () => {
    if (step === 0) return questionText.trim().length > 0
    if (step === 2) return question.answers.every((a) => a.trim())
    return true
  }

  const variants = {
    enter: (d: number) => ({ x: d > 0 ? 50 : -50, opacity: 0 }),
    center: { x: 0, opacity: 1 },
    exit: (d: number) => ({ x: d > 0 ? -50 : 50, opacity: 0 }),
  }

  return (
    <div className="flex flex-col gap-3">
      {/* Step progress */}
      <div className="flex items-center gap-1">
        {STEPS.map((s, i) => (
          <button
            key={i}
            onClick={() => i < step && go(i)}
            className={`flex flex-1 flex-col items-center gap-0.5 rounded-md py-1.5 text-xs font-semibold transition-colors ${
              i === step
                ? "bg-[#7d9e7a] text-white"
                : i < step
                  ? "cursor-pointer bg-[#f5f0e8] text-[#2d4a2d] hover:bg-[#e8d5a3]"
                  : "bg-gray-100 text-gray-400"
            }`}
          >
            <span>{s.icon}</span>
            <span className="text-[10px]">{s.label}</span>
          </button>
        ))}
      </div>

      {/* Animated step content */}
      <div className="relative overflow-hidden">
        <AnimatePresence mode="wait" custom={dir}>
          <motion.div
            key={step}
            custom={dir}
            variants={variants}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ duration: 0.18, ease: "easeInOut" }}
            className="flex flex-col gap-3"
          >
            {/* ── Step 0: Category + Question ── */}
            {step === 0 && (
              <div className="flex flex-col gap-3">
                <div>
                  <p className="mb-1.5 text-xs font-semibold text-gray-500">Kategoria (valinnainen)</p>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {selectedCategory && (
                      <button
                        onClick={() => setCategory(null)}
                        className="rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-400 hover:bg-red-50 hover:text-red-400"
                      >
                        ✕ Poista
                      </button>
                    )}
                    {usedCategories.map((cat) => (
                      <button
                        key={cat}
                        onClick={() => setCategory(cat)}
                        className={`rounded-full px-3 py-0.5 text-xs font-bold transition-all ${
                          selectedCategory === cat
                            ? categoryStyle(cat) + " ring-2 ring-offset-1 ring-[#7d9e7a]"
                            : "bg-[#f5f0e8] text-[#2d4a2d] hover:bg-[#e8d5a3]"
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                    <div className="flex items-center gap-1">
                      <input
                        className="w-28 rounded-full border border-dashed border-gray-300 px-2 py-0.5 text-xs uppercase focus:border-[#7d9e7a] focus:outline-none"
                        placeholder="+ Uusi"
                        value={newCat}
                        onChange={(e) => setNewCat(e.target.value.toUpperCase())}
                        onKeyDown={(e) => e.key === "Enter" && applyNewCat()}
                      />
                      {newCat.trim() && (
                        <button
                          onClick={applyNewCat}
                          className="rounded-full bg-[#7d9e7a] px-2 py-0.5 text-xs font-bold text-white"
                        >
                          ✓
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <div>
                  <p className="mb-1 text-xs font-semibold text-gray-500">Kysymyksen teksti</p>
                  <textarea
                    autoFocus
                    className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-[#7d9e7a] focus:outline-none"
                    rows={3}
                    value={questionText}
                    onChange={(e) => setQuestionText(e.target.value)}
                    placeholder="Kirjoita kysymys tähän..."
                  />
                </div>

                {/* Live preview */}
                {(selectedCategory || questionText) && (
                  <div className="rounded-md bg-[#1a2e1a] px-4 py-3 text-center">
                    {selectedCategory && (
                      <span className={`mb-2 inline-block rounded-full px-3 py-0.5 text-xs font-bold uppercase tracking-widest ${categoryStyle(selectedCategory)}`}>
                        {selectedCategory}
                      </span>
                    )}
                    <p className="text-sm font-bold text-white">
                      {questionText || <span className="italic text-white/40">Kysymyksen teksti...</span>}
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* ── Step 1: Image ── */}
            {step === 1 && (
              <div className="flex flex-col gap-3">
                <p className="text-xs font-semibold text-gray-500">Kuva (valinnainen)</p>
                <div className="flex gap-2">
                  <input
                    className="flex-1 rounded-md border border-gray-200 px-2 py-2 text-sm focus:border-[#7d9e7a] focus:outline-none"
                    value={question.image ?? ""}
                    onChange={(e) => onChange({ image: e.target.value || undefined })}
                    placeholder="https://..."
                  />
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    disabled={uploading}
                    className="shrink-0 rounded-md border border-[#7d9e7a] px-3 py-2 text-xs font-semibold text-[#7d9e7a] hover:bg-[#f5f0e8] disabled:opacity-50"
                  >
                    {uploading ? "⏳" : "📁 Lataa"}
                  </button>
                </div>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0]
                    if (file) onUploadImage(file)
                    e.target.value = ""
                  }}
                />
                {question.image ? (
                  <div className="relative w-fit mx-auto">
                    <img
                      src={question.image}
                      alt="esikatselu"
                      className="max-h-48 rounded-md border border-gray-200 object-contain"
                    />
                    <button
                      onClick={() => onChange({ image: undefined })}
                      className="absolute -right-2 -top-2 flex h-5 w-5 items-center justify-center rounded-full bg-red-400 text-xs text-white hover:bg-red-500"
                    >
                      ✕
                    </button>
                  </div>
                ) : (
                  <div className="flex h-32 items-center justify-center rounded-md border-2 border-dashed border-gray-200 text-gray-400">
                    <span className="text-sm">Ei kuvaa — voit ohittaa tämän vaiheen</span>
                  </div>
                )}
              </div>
            )}

            {/* ── Step 2: Answers ── */}
            {step === 2 && (
              <div className="flex flex-col gap-2">
                <p className="text-xs font-semibold text-gray-500">
                  Klikkaa värillistä nappia merkitäksesi oikean vastauksen
                </p>
                {question.answers.map((ans, aIdx) => (
                  <div key={aIdx} className="flex items-center gap-2">
                    <button
                      onClick={() => onChange({ solution: aIdx })}
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-xs font-bold text-white transition-all ${
                        ANSWER_BG[aIdx]
                      } ${question.solution === aIdx ? "ring-2 ring-offset-1 ring-gray-400 scale-110" : "opacity-60"}`}
                    >
                      {ANSWER_LABELS[aIdx]}
                    </button>
                    <input
                      autoFocus={aIdx === 0}
                      className="flex-1 rounded-md border border-gray-200 px-2 py-1.5 text-sm focus:border-[#7d9e7a] focus:outline-none"
                      value={ans}
                      onChange={(e) => updateAnswer(aIdx, e.target.value)}
                      placeholder={`Vastaus ${ANSWER_LABELS[aIdx]}`}
                    />
                    {question.answers.length > 2 && (
                      <button
                        onClick={() => removeAnswer(aIdx)}
                        className="text-gray-300 hover:text-red-400"
                      >
                        ✕
                      </button>
                    )}
                  </div>
                ))}
                {question.answers.length < 4 && (
                  <button
                    onClick={addAnswer}
                    className="mt-1 text-xs font-semibold text-[#7d9e7a] hover:underline text-left"
                  >
                    + Lisää vastausvaihtoehto
                  </button>
                )}
              </div>
            )}

            {/* ── Step 3: Timing + summary ── */}
            {step === 3 && (
              <div className="flex flex-col gap-4">
                <div className="flex gap-3">
                  <label className="flex flex-1 flex-col gap-1">
                    <span className="text-xs font-semibold text-gray-500">Vastausaika (s)</span>
                    <div className="flex items-center gap-2">
                      <input
                        type="range"
                        min={5}
                        max={120}
                        step={5}
                        value={question.time}
                        onChange={(e) => onChange({ time: Number(e.target.value) })}
                        className="flex-1 accent-[#7d9e7a]"
                      />
                      <span className="w-8 text-center text-sm font-bold text-[#2d4a2d]">{question.time}</span>
                    </div>
                  </label>
                  <label className="flex flex-1 flex-col gap-1">
                    <span className="text-xs font-semibold text-gray-500">Näyttöaika (s)</span>
                    <div className="flex items-center gap-2">
                      <input
                        type="range"
                        min={2}
                        max={30}
                        step={1}
                        value={question.cooldown}
                        onChange={(e) => onChange({ cooldown: Number(e.target.value) })}
                        className="flex-1 accent-[#7d9e7a]"
                      />
                      <span className="w-8 text-center text-sm font-bold text-[#2d4a2d]">{question.cooldown}</span>
                    </div>
                  </label>
                </div>

                {/* Mini summary */}
                <div className="rounded-md bg-[#1a2e1a] p-3 space-y-2">
                  <div className="text-center">
                    {selectedCategory && (
                      <span className={`mb-1 inline-block rounded-full px-2 py-0.5 text-xs font-bold uppercase ${categoryStyle(selectedCategory)}`}>
                        {selectedCategory}
                      </span>
                    )}
                    <p className="text-xs font-bold text-white">{questionText}</p>
                  </div>
                  {question.image && (
                    <img src={question.image} alt="" className="mx-auto max-h-20 rounded object-contain" />
                  )}
                  <div className="grid grid-cols-2 gap-1">
                    {question.answers.map((ans, i) => (
                      <div
                        key={i}
                        className={`rounded px-2 py-1 text-xs font-semibold text-white ${ANSWER_BG[i]} ${i === question.solution ? "ring-2 ring-white/60" : "opacity-70"}`}
                      >
                        {ANSWER_LABELS[i]}: {ans || "—"}
                      </div>
                    ))}
                  </div>
                  <p className="text-center text-xs text-white/50">{question.time}s vastausaika · {question.cooldown}s näyttöaika</p>
                </div>
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Navigation + actions */}
      <div className="flex items-center justify-between border-t border-gray-100 pt-2">
        <div className="flex gap-1">
          <button
            onClick={() => go(step - 1)}
            disabled={step === 0}
            className="rounded px-2 py-1 text-xs font-semibold text-gray-500 hover:bg-gray-100 disabled:opacity-30"
          >
            ← Edellinen
          </button>
          {step < STEPS.length - 1 && (
            <button
              onClick={() => go(step + 1)}
              disabled={!canGoNext()}
              className="rounded bg-[#7d9e7a] px-3 py-1 text-xs font-semibold text-white hover:bg-[#6a8a67] disabled:opacity-40"
            >
              Seuraava →
            </button>
          )}
          {step === STEPS.length - 1 && (
            <span className="px-2 py-1 text-xs text-[#7d9e7a] font-semibold">✓ Valmis</span>
          )}
        </div>

        <div className="flex gap-1">
          <button
            onClick={onMoveUp}
            disabled={!canMoveUp}
            className="rounded px-2 py-1 text-xs text-gray-400 hover:bg-gray-100 disabled:opacity-30"
            title="Siirrä ylös"
          >↑</button>
          <button
            onClick={onMoveDown}
            disabled={!canMoveDown}
            className="rounded px-2 py-1 text-xs text-gray-400 hover:bg-gray-100 disabled:opacity-30"
            title="Siirrä alas"
          >↓</button>
          <button
            onClick={onRemove}
            disabled={!canRemove}
            className="rounded px-2 py-1 text-xs text-red-400 hover:bg-red-50 disabled:opacity-30"
          >
            Poista
          </button>
        </div>
      </div>
    </div>
  )
}
