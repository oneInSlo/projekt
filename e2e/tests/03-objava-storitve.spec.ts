import { expect, test } from "@playwright/test"
import { createSalonViaApi, loginViaUi, registerUserViaApi, uniqueSuffix } from "./support"

test("vodja salona objavi storitev, ki ostane po osvežitvi in je vidna na profilu salona", async ({ page, request }) => {
  const manager = await registerUserViaApi(request, "salon_manager", "vodja")
  const salonName = `E2E Storitve ${uniqueSuffix()}`
  const salon = await createSalonViaApi(request, manager.accessToken, {
    name: salonName,
    categoryName: "Trajni lak (Gelish)",
    regionName: "Savinjska",
  })
  const serviceName = `Gelish manikura ${uniqueSuffix()}`

  await loginViaUi(page, manager.email)
  await expect(page).toHaveURL(/\/dashboard$/)
  await page.getByRole("link", { name: "Storitve", exact: true }).click()
  await expect(page).toHaveURL(/\/dashboard\/services$/)
  await expect(page.getByText("Salon še nima objavljenih storitev")).toBeVisible()

  await page.getByRole("button", { name: "Dodaj storitev" }).click()
  await expect(page.getByText("Vnesite naziv storitve.")).toBeVisible()
  await expect(page.getByText("Izberite kategorijo.")).toBeVisible()

  await page.getByLabel("Naziv").fill(serviceName)
  await page.getByLabel("Trajanje (min)").fill("60")
  await page.getByLabel("Cena (€)").fill("35,00")
  await page.getByLabel("Kategorija").selectOption({ label: "Trajni lak (Gelish)" })
  await page.getByRole("button", { name: "Dodaj storitev" }).click()

  await expect(page.getByRole("status")).toHaveText(`Storitev »${serviceName}« je objavljena.`)
  await expect(page.getByText(serviceName, { exact: true })).toBeVisible()

  await page.reload()
  const savedService = page.getByRole("listitem").filter({ hasText: serviceName })
  await expect(savedService).toContainText("60 min")
  await expect(savedService).toContainText(/35,00\s€/)

  await page.goto(`/salon/${salon.id}`)
  await expect(page.getByRole("heading", { name: salonName })).toBeVisible()
  const profileService = page.getByRole("listitem").filter({ hasText: serviceName })
  await expect(profileService).toContainText("Trajni lak (Gelish) · 60 min")
  await expect(profileService).toContainText(/35,00\s€/)
})
