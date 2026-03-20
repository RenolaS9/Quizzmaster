import type { QuizzWithId } from "@rahoot/common/types/game"
import ManagerPassword from "@rahoot/web/features/game/components/create/ManagerPassword"
import QuizzEditor from "@rahoot/web/features/game/components/create/QuizzEditor"
import Results from "@rahoot/web/features/game/components/create/Results"
import SelectQuizz from "@rahoot/web/features/game/components/create/SelectQuizz"
import {
  useEvent,
  useSocket,
} from "@rahoot/web/features/game/contexts/socketProvider"
import { useEffect, useState } from "react"

const STORAGE_KEY = "manager:password"

const ManagerAuthPage = () => {
  const { socket } = useSocket()

  const [isAuth, setIsAuth] = useState(false)
  const [quizzList, setQuizzList] = useState<QuizzWithId[]>([])
  const [showResults, setShowResults] = useState(false)
  const [editingQuizz, setEditingQuizz] = useState<QuizzWithId | null | undefined>(undefined)

  // Auto-login with saved password once socket is ready
  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (saved && socket) {
      socket.emit("manager:auth", saved)
    }
  }, [socket])

  useEvent("manager:quizzList", (quizzList) => {
    setIsAuth(true)
    setQuizzList(quizzList)
  })

  useEvent("manager:errorMessage", () => {
    // Saved password rejected — clear it so the form shows
    localStorage.removeItem(STORAGE_KEY)
  })

  useEvent("manager:gameCreated", ({ gameId, inviteCode }) => {
    window.open(`/party/manager/${gameId}`, "_blank")
    socket?.emit("manager:getActiveGames")
  })

  const handleAuth = (password: string) => {
    localStorage.setItem(STORAGE_KEY, password)
    socket?.emit("manager:auth", password)
  }
  const handleCreate = (quizzId: string) => {
    socket?.emit("game:create", quizzId)
  }

  if (!isAuth) {
    return <ManagerPassword onSubmit={handleAuth} />
  }

  if (showResults) {
    return <Results onBack={() => setShowResults(false)} />
  }

  if (editingQuizz !== undefined) {
    return (
      <QuizzEditor
        quizz={editingQuizz}
        onBack={() => setEditingQuizz(undefined)}
      />
    )
  }

  return (
    <SelectQuizz
      quizzList={quizzList}
      onSelect={handleCreate}
      onShowResults={() => setShowResults(true)}
      onEdit={(quizz) => setEditingQuizz(quizz)}
    />
  )
}

export default ManagerAuthPage
