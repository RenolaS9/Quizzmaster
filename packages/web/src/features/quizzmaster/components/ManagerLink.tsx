import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

/** The discreet "pelinjohtaja →" link in the corner of the home page. */
const ManagerLink = () => {
  const { t } = useTranslation()

  return (
    <Link
      to="/manager"
      className="absolute right-5 bottom-4 text-sm text-white/40 transition-colors hover:text-white/80"
    >
      {t("quizzmaster:managerLink")}
    </Link>
  )
}

export default ManagerLink
