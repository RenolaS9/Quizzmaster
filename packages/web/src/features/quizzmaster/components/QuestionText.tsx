import { splitCategory } from "@razzia/common/quizzmaster"
import { categoryColor } from "@razzia/web/features/quizzmaster/utils"

interface Props {
  question: string
  category?: string
}

/** The question text with its category badge (ALL-CAPS prefix or category). */
const QuestionText = ({ question, category }: Props) => {
  const split = splitCategory(question, category)

  return (
    <>
      {split.category && (
        <span
          data-testid="category-badge"
          className="mx-auto mb-3 block w-fit rounded-full px-5 py-1 text-sm font-bold tracking-widest text-white uppercase shadow-md"
          style={{ backgroundColor: categoryColor(split.category) }}
        >
          {split.category}
        </span>
      )}
      {split.text}
    </>
  )
}

export default QuestionText
