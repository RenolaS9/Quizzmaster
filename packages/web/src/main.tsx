import "@fontsource-variable/rubik/wght.css"
import { RouterProvider, createRouter } from "@tanstack/react-router"
import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import { applyBranding, loadBranding } from "@razzia/web/branding"
import "@razzia/web/index.css"
import Toaster from "@razzia/web/components/Toaster"
import { socketClient } from "@razzia/web/features/game/contexts/socket-context"
import { defaultLanguageFromBranding } from "@razzia/web/features/quizzmaster/utils"
import i18n from "@razzia/web/i18n"
import { routeTree } from "@razzia/web/route.gen"

const router = createRouter({ routeTree, context: { socket: socketClient } })

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router
  }
}

const root = document.getElementById("root")

if (!root) {
  throw new Error("Root element not found")
}

const branding = await loadBranding()

applyBranding(branding)
defaultLanguageFromBranding(branding, (lang) => i18n.changeLanguage(lang))

createRoot(root).render(
  <StrictMode>
    <RouterProvider router={router} />
    <Toaster />
  </StrictMode>,
)
