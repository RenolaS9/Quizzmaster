import { MonitorPlay } from "lucide-react"
import { useTranslation } from "react-i18next"

/** Opens the big-screen display of this game (for a TV or projector). */
const DisplayLink = ({ inviteCode }: { inviteCode?: string | null }) => {
  const { t } = useTranslation()

  if (!inviteCode) {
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
      <span className="font-mono text-sm text-white/70">
        {window.location.host}
        {href}
      </span>
    </a>
  )
}

export default DisplayLink
