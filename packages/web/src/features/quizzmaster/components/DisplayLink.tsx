import { MonitorPlay } from "lucide-react"
import { useTranslation } from "react-i18next"

interface Props {
  inviteCode?: string | null
  locked?: boolean
}

/** Opens the big-screen display of this game (for a TV or projector). */
const DisplayLink = ({ inviteCode, locked }: Props) => {
  const { t } = useTranslation()

  if (!inviteCode || locked) {
    return null
  }

  const href = `/display?pin=${inviteCode}`

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="mb-6 flex items-center gap-2 rounded-lg bg-black/40 px-4 py-2 font-bold text-white hover:bg-black/60"
    >
      <MonitorPlay className="size-5" />
      {t("quizzmaster:display.open")}
    </a>
  )
}

export default DisplayLink
