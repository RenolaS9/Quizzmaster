import { QM_QUIZZ, QM_SHORT_QUIZZ } from "@razzia/e2e/utils/constants"
import { expect, test } from "@razzia/e2e/utils/fixtures"
import { t } from "@razzia/e2e/utils/i18n"
import {
  createGame,
  loginManager,
  next,
  startGame,
} from "@razzia/e2e/utils/manager"
import { answer, joinGame } from "@razzia/e2e/utils/player"
import { seedResult } from "@razzia/e2e/utils/results"

const roster = (page: import("@playwright/test").Page) =>
  page.getByRole("list", { name: t("quizzmaster:lobby.roster") })

test("follows a game on the big-screen display", async ({
  page: manager,
  newPage,
}) => {
  const pin = await createGame(manager, QM_QUIZZ)
  const display = await newPage()

  await display.goto(`/display?pin=${pin}`)
  await expect(display.getByText(pin, { exact: true })).toBeVisible()
  await expect(display.getByText(QM_QUIZZ)).toBeVisible()

  const alice = await newPage()

  await joinGame(alice, pin, "Alice")
  await expect(roster(display).getByText("Alice")).toBeVisible()

  await startGame(manager)

  await expect(
    display.getByText("What is the capital of France?"),
  ).toBeVisible()
  await expect(display.getByTestId("category-badge")).toHaveText("TRIVIA")

  await answer(alice, "Paris")
  await expect(alice.getByText(t("game:correct"))).toBeVisible()

  // The manager's reveal and leaderboard reach the display too
  await expect(
    display.getByText("What is the capital of France?"),
  ).toBeVisible()
  await next(manager)
  await expect(display.getByText(t("game:leaderboard"))).toBeVisible()

  // ...without any of the manager's controls
  await expect(
    display.getByRole("button", { name: t("common:next") }),
  ).toHaveCount(0)
})

test("asks for a PIN when the display has none", async ({ page }) => {
  await page.goto("/display")

  await expect(page.getByText(t("quizzmaster:display.pinLabel"))).toBeVisible()
})

test("shows the live lobby roster to players", async ({
  page: manager,
  newPage,
}) => {
  const pin = await createGame(manager, QM_SHORT_QUIZZ)
  const alice = await newPage()
  const bob = await newPage()

  await joinGame(alice, pin, "Alice")
  await expect(
    alice.getByText(t("quizzmaster:lobby.present", { n: 1 })),
  ).toBeVisible()

  await joinGame(bob, pin, "Bob")

  // Alice sees Bob arrive, Bob (a late joiner) sees Alice already there
  await expect(roster(alice).getByText("Bob")).toBeVisible()
  await expect(roster(bob).getByText("Alice")).toBeVisible()
  await expect(
    alice.getByText(t("quizzmaster:lobby.present", { n: 2 })),
  ).toBeVisible()
})

test("awards the streak, shows the fire and the right answer", async ({
  page: manager,
  newPage,
}) => {
  const pin = await createGame(manager, QM_QUIZZ)
  const alice = await newPage()
  const bob = await newPage()

  await joinGame(alice, pin, "Alice")
  await joinGame(bob, pin, "Bob")
  await startGame(manager)

  await expect(alice.getByTestId("category-badge")).toHaveText("TRIVIA")
  await answer(alice, "Paris")
  await answer(bob, "Lyon")

  await expect(bob.getByText(t("game:wrong"))).toBeVisible()
  await expect(
    bob.getByText(t("quizzmaster:result.correctAnswer")),
  ).toBeVisible()
  await expect(bob.getByText("Paris", { exact: true })).toBeVisible()

  await next(manager)
  await next(manager)

  await answer(alice, "4")
  await answer(bob, "3")

  await expect(alice.getByText(t("game:correct"))).toBeVisible()
  await expect(
    alice.getByText(t("quizzmaster:streak.inARow", { n: 2 })),
  ).toBeVisible()
  await expect(bob.getByText(t("game:wrong"))).toBeVisible()
  await expect(
    bob.getByText(t("quizzmaster:streak.inARow", { n: 1 })),
  ).toHaveCount(0)
})

test("lists every player under the podium", async ({
  page: manager,
  newPage,
}) => {
  const pin = await createGame(manager, QM_SHORT_QUIZZ)
  const names = ["Alice", "Bob", "Carol", "Dave", "Eve"]
  const players = await Promise.all(names.map(() => newPage()))

  await Promise.all(
    players.map((player, index) => joinGame(player, pin, names[index])),
  )

  await startGame(manager)

  await Promise.all(players.map((player) => answer(player, "Blue")))

  await next(manager)

  const standings = manager.getByRole("list", {
    name: t("quizzmaster:podium.standings"),
  })

  await expect(standings.getByText(/^#4 /u)).toBeVisible()
  await expect(standings.getByText(/^#5 /u)).toBeVisible()
})

test("remembers the manager password", async ({ page }) => {
  await loginManager(page)

  // The session token is gone, the remembered password logs back in
  await page.evaluate(() => localStorage.removeItem("token"))
  await page.goto("/manager")

  await expect(page).toHaveURL(/\/manager\/config$/u)

  await page.getByRole("button", { name: t("manager:logout") }).click()
  await expect(page).toHaveURL(/\/manager$/u)
  await page.reload()
  await expect(
    page.getByPlaceholder(t("manager:passwordPlaceholder")),
  ).toBeVisible()
})

test("links the manager page from the home page", async ({ page }) => {
  await page.goto("/")
  await page.getByRole("link", { name: t("quizzmaster:managerLink") }).click()

  await expect(
    page.getByPlaceholder(t("manager:passwordPlaceholder")),
  ).toBeVisible()
})

test("controls a running game from another device", async ({
  page: laptop,
  newPage,
}) => {
  const pin = await createGame(laptop, QM_SHORT_QUIZZ)
  const phone = await newPage()

  await loginManager(phone)
  await phone
    .getByRole("button", { name: t("quizzmaster:activeGames.tab") })
    .click()
  await expect(phone.getByText(pin)).toBeVisible()
  await phone
    .getByRole("listitem")
    .filter({ hasText: pin })
    .getByRole("link", { name: t("quizzmaster:activeGames.control") })
    .click()

  await expect(
    phone.getByRole("button", { name: t("game:startGame"), exact: true }),
  ).toBeVisible()
  await expect(phone.getByText(pin, { exact: true })).toBeVisible()

  // The laptop hands over: it is sent back to the dashboard
  await expect(laptop).toHaveURL(/\/manager\/config$/u)

  // ...and leaving does not close the lobby the phone now runs
  const player = await newPage()

  await joinGame(player, pin, "Late")
  await expect(phone.getByText("Late")).toBeVisible()
})

test("starts in the branded default language", async ({ page }) => {
  await page.route("**/branding/theme.json", (route) =>
    route.fulfill({ json: { appName: "Quizzmaster", language: "fi" } }),
  )

  await page.goto("/")

  await expect(page.getByRole("link", { name: "pelinjohtaja →" })).toBeVisible()
})

test("shows the standings of a game migrated from the old fork", async ({
  page: manager,
}) => {
  const subject = `Migrated result ${Date.now()}`

  seedResult({
    gameMode: "quiz",
    subject,
    players: [
      { username: "Alice", points: 1500, rank: 1 },
      { username: "Bob", points: 900, rank: 2 },
    ],
    questions: [],
  })

  await loginManager(manager)
  await manager
    .getByRole("button", { name: t("manager:tabs.results"), exact: true })
    .click()
  await manager.getByRole("button", { name: new RegExp(subject, "u") }).click()

  const standings = manager.getByRole("list", {
    name: t("quizzmaster:podium.standings"),
  })

  await expect(standings.getByText("#2 Bob")).toBeVisible()
  await expect(
    manager.getByText(t("quizzmaster:result.standingsOnly")),
  ).toBeVisible()
})

test("hides the display link while the room is locked", async ({
  page: manager,
}) => {
  await createGame(manager, QM_SHORT_QUIZZ)

  const link = manager.getByRole("link", {
    name: t("quizzmaster:display.open"),
  })

  await expect(link).toBeVisible()
  await manager.getByRole("button", { name: t("game:lock.lock") }).click()
  await expect(link).toHaveCount(0)
})
