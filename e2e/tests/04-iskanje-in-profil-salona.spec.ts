import { expect, test } from "@playwright/test"
import {
  createSalonViaApi,
  createServiceViaApi,
  loginViaUi,
  registerUserViaApi,
  uniqueSuffix,
} from "./support"

test("stranka poišče salon s kombinacijo filtrov in odpre njegov profil s storitvami", async ({ page, request }) => {
  const token = uniqueSuffix()
  const salonName = `Lunin kotiček ${token}`
  const manager = await registerUserViaApi(request, "salon_manager", "vodja")
  const salon = await createSalonViaApi(request, manager.accessToken, {
    name: salonName,
    categoryName: "Nail Art in poslikave",
    regionName: "Gorenjska",
  })
  await createServiceViaApi(request, manager.accessToken, {
    name: "Poslikava nohtov",
    duration_minutes: 90,
    price: 45,
    category_id: salon.categoryId,
  })
  const customer = await registerUserViaApi(request, "customer", "stranka")

  await loginViaUi(page, customer.email)
  await expect(page.getByRole("heading", { name: "Poiščite svoj salon" })).toBeVisible()

  await page.getByLabel("Naziv salona:").fill(`neobstojec-${token}`)
  await page.getByRole("button", { name: "Išči" }).click()
  await expect(page.getByText("Ni najdenih salonov.")).toBeVisible()

  await page.getByLabel("Naziv salona:").fill(token)
  await page.getByLabel("Kategorija salona").selectOption({ label: "Nail Art in poslikave" })
  await page.getByLabel("Regija salona:").selectOption({ label: "Gorenjska" })
  await page.getByRole("button", { name: "Išči" }).click()

  const results = page.getByRole("listitem").filter({ hasText: token })
  await expect(results).toHaveCount(1)
  await expect(results).toContainText(salonName)
  await expect(results).toContainText("Nail Art in poslikave")

  await results.getByText("Ogled profila").click()
  await expect(page).toHaveURL(new RegExp(`/salon/${salon.id}$`))
  await expect(page.getByRole("heading", { name: salonName })).toBeVisible()
  await expect(page.getByText("Nail Art in poslikave • Podravska")).toBeVisible()
  await expect(page.getByText("Testna ulica 1")).toBeVisible()
  await expect(page.getByText("@e2e_salon")).toBeVisible()

  const service = page.getByRole("listitem").filter({ hasText: "Poslikava nohtov" })
  await expect(service).toContainText("90 min")
  await expect(service).toContainText(/45,00\s€/)
})
