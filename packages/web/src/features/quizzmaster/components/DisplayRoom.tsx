import { QRCodeSVG } from "qrcode.react"
import { useTranslation } from "react-i18next"
import type { LobbyPlayer } from "@razzia/common/quizzmaster"
import LobbyRoster from "@razzia/web/features/quizzmaster/components/LobbyRoster"

interface Props {
  subject: string
  inviteCode: string
  roster: LobbyPlayer[]
}

/** The lobby on the big screen: how to join, and who already did. */
const DisplayRoom = ({ subject, inviteCode, roster }: Props) => {
  const { t } = useTranslation()
  const webUrl = window.location.origin

  return (
    <section className="relative mx-auto flex w-full max-w-7xl flex-1 flex-col items-center justify-center px-2">
      <h2 className="mb-8 text-center text-4xl font-bold text-white drop-shadow-lg md:text-5xl">
        {subject}
      </h2>

      <div className="flex flex-col items-center gap-3 md:flex-row md:items-stretch">
        <div className="flex flex-col items-center justify-center rounded-xl bg-white px-8 py-4 md:flex-row">
          <div>
            <p className="text-2xl font-bold">{t("game:joinInstruction")}</p>
            <p className="max-w-72 text-xl font-extrabold break-all">
              {webUrl}
            </p>
          </div>
          <div className="my-4 h-0.5 w-full bg-gray-300 md:mx-6 md:h-full md:w-0.5" />
          <div>
            <p className="text-2xl font-bold">{t("game:gamePinLabel")}</p>
            <p className="text-7xl font-extrabold tabular-nums">{inviteCode}</p>
          </div>
        </div>
        <div className="flex shrink-0 rounded-xl bg-white p-3">
          <QRCodeSVG
            aria-label={t("game:showQrCode")}
            className="size-48"
            value={`${webUrl}?pin=${inviteCode}`}
          />
        </div>
      </div>

      <LobbyRoster initial={roster} large />
    </section>
  )
}

export default DisplayRoom
