import type { Quizz, QuizzWithId } from "@rahoot/common/types/game"
import Button from "@rahoot/web/features/game/components/Button"
import { QuestionWizard } from "@rahoot/web/features/game/components/create/QuestionWizard"
import { useEvent, useSocket } from "@rahoot/web/features/game/contexts/socketProvider"
import { useMemo, useRef, useState } from "react"
import toast from "react-hot-toast"

type Question = Quizz["questions"][number]

type Props = {
  quizz: QuizzWithId | null
  onBack: () => void
}

const CATEGORY_RE = /^([A-ZÄÖÅ][A-ZÄÖÅ\s]{1,}): /
const extractCategory = (q: string) => q.match(CATEGORY_RE)?.[1] ?? null

const emptyQuestion = (): Question => ({
  question: "",
  answers: ["", "", "", ""],
  solution: 0,
  cooldown: 5,
  time: 20,
})

const generateId = (subject: string) => {
  const slug =
    subject
      .toLowerCase()
      .replace(/[^a-z0-9]+/gi, "-")
      .replace(/^-|-$/g, "") || "visa"
  return `${slug}-${Date.now()}`
}

const QuizzEditor = ({ quizz, onBack }: Props) => {
  const { socket } = useSocket()
  const isNew = quizz === null

  const [subject, setSubject] = useState(quizz?.subject ?? "")
  const [questions, setQuestions] = useState<Question[]>(quizz?.questions ?? [emptyQuestion()])
  const [expandedIdx, setExpandedIdx] = useState<number>(0)
  const [uploadingIdx, setUploadingIdx] = useState<number | null>(null)
  const pendingUploadIdx = useRef<number | null>(null)

  // Unique categories used across this quiz's questions (for wizard chips)
  const usedCategories = useMemo(() => {
    const seen = new Set<string>()
    questions.forEach((q) => {
      const cat = extractCategory(q.question)
      if (cat) seen.add(cat)
    })
    return Array.from(seen)
  }, [questions])

  useEvent("manager:imageUploaded", ({ url }) => {
    const idx = pendingUploadIdx.current
    if (idx !== null) {
      updateQuestion(idx, { image: url })
      pendingUploadIdx.current = null
    }
    setUploadingIdx(null)
  })

  const handleUploadImage = (qIdx: number, file: File) => {
    pendingUploadIdx.current = qIdx
    setUploadingIdx(qIdx)
    const reader = new FileReader()
    reader.onload = () => {
      socket?.emit("manager:uploadImage", {
        filename: file.name,
        base64: reader.result as string,
      })
    }
    reader.readAsDataURL(file)
  }

  const updateQuestion = (idx: number, patch: Partial<Question>) => {
    setQuestions((qs) => qs.map((q, i) => (i === idx ? { ...q, ...patch } : q)))
  }

  const addQuestion = () => {
    const newIdx = questions.length
    setQuestions((qs) => [...qs, emptyQuestion()])
    setExpandedIdx(newIdx)
  }

  const removeQuestion = (idx: number) => {
    if (questions.length <= 1) return
    setQuestions((qs) => qs.filter((_, i) => i !== idx))
    setExpandedIdx(Math.max(0, idx - 1))
  }

  const moveQuestion = (idx: number, dir: -1 | 1) => {
    const next = idx + dir
    if (next < 0 || next >= questions.length) return
    setQuestions((qs) => {
      const arr = [...qs]
      ;[arr[idx], arr[next]] = [arr[next], arr[idx]]
      return arr
    })
    setExpandedIdx(next)
  }

  const handleSave = () => {
    if (!subject.trim()) {
      toast.error("Anna visalle nimi")
      return
    }
    for (let i = 0; i < questions.length; i++) {
      const q = questions[i]
      if (!q.question.trim()) {
        toast.error(`Kysymys ${i + 1} on tyhjä`)
        return
      }
      if (q.answers.some((a) => !a.trim())) {
        toast.error(`Kysymyksessä ${i + 1} on tyhjiä vastauksia`)
        return
      }
    }
    const id = isNew ? generateId(subject) : quizz!.id
    const data: Quizz = { subject: subject.trim(), questions }
    socket?.emit("manager:saveQuizz", { id, quizz: data })
    toast.success(isNew ? "Visa luotu!" : "Visa tallennettu!")
    onBack()
  }

  const handleDelete = () => {
    if (!quizz) return
    if (!window.confirm(`Poistetaanko visa "${quizz.subject}"?`)) return
    socket?.emit("manager:deleteQuizz", { id: quizz.id })
    toast.success("Visa poistettu")
    onBack()
  }

  return (
    <div className="z-10 flex w-full max-w-lg flex-col gap-4 rounded-md bg-white p-4 shadow-sm">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">{isNew ? "Uusi visa" : "Muokkaa visaa"}</h1>
        <button onClick={onBack} className="text-sm font-semibold text-[#7d9e7a] hover:underline">
          ← Takaisin
        </button>
      </div>

      {/* Quiz name */}
      <div>
        <label className="mb-1 block text-sm font-semibold text-gray-600">Visan nimi</label>
        <input
          className="w-full rounded-md border border-gray-300 px-3 py-2 text-lg font-bold focus:border-[#7d9e7a] focus:outline-none"
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          placeholder="esim. 60 vuotta tarinoita"
        />
      </div>

      {/* Question list */}
      <div className="space-y-2">
        <p className="text-sm font-semibold text-gray-600">Kysymykset ({questions.length})</p>

        {questions.map((q, qIdx) => (
          <div key={qIdx} className="overflow-hidden rounded-md border border-gray-200">
            {/* Accordion header */}
            <button
              className="flex w-full items-center justify-between px-3 py-2 text-left text-sm font-semibold hover:bg-gray-50"
              onClick={() => setExpandedIdx(expandedIdx === qIdx ? -1 : qIdx)}
            >
              <span className="truncate text-gray-700">
                {qIdx + 1}.{" "}
                {q.question || <span className="italic text-gray-400">Tyhjä kysymys</span>}
              </span>
              <span className="ml-2 shrink-0 text-gray-400">{expandedIdx === qIdx ? "▲" : "▼"}</span>
            </button>

            {expandedIdx === qIdx && (
              <div className="border-t border-gray-100 px-3 pb-3 pt-3">
                <QuestionWizard
                  question={q}
                  onChange={(patch) => updateQuestion(qIdx, patch)}
                  usedCategories={usedCategories}
                  onUploadImage={(file) => handleUploadImage(qIdx, file)}
                  uploading={uploadingIdx === qIdx}
                  canRemove={questions.length > 1}
                  canMoveUp={qIdx > 0}
                  canMoveDown={qIdx < questions.length - 1}
                  onRemove={() => removeQuestion(qIdx)}
                  onMoveUp={() => moveQuestion(qIdx, -1)}
                  onMoveDown={() => moveQuestion(qIdx, 1)}
                />
              </div>
            )}
          </div>
        ))}

        <button
          onClick={addQuestion}
          className="w-full rounded-md border-2 border-dashed border-[#7d9e7a] py-2 text-sm font-semibold text-[#7d9e7a] hover:bg-[#f5f0e8]"
        >
          + Lisää kysymys
        </button>
      </div>

      {/* Save / delete */}
      <div className="flex flex-col gap-2 border-t border-gray-100 pt-2">
        <Button onClick={handleSave}>{isNew ? "Luo visa" : "Tallenna muutokset"}</Button>
        {!isNew && (
          <button onClick={handleDelete} className="text-sm font-semibold text-red-400 hover:underline">
            Poista visa
          </button>
        )}
      </div>
    </div>
  )
}

export default QuizzEditor
