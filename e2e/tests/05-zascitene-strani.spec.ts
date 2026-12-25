import { expect, test } from "@playwright/test"
import { loginViaUi, registerUserViaApi } from "./support"

test("neprijavljen uporabnik ne pride do zaščitenih strani, stranka pa ne do strani vodje salona", async ({ page, request }) => {
  const customer = await registerUserViaApi(request, "customer", "stranka")

  await page.goto("/dashboard")
  await expect(page).toHaveURL(/\/login$/)
  await page.goto("/dashboard/services")
  await expect(page).toHaveURL(/\/login$/)

  await loginViaUi(page, customer.email, "NapacnoGeslo123")
  await expect(page.getByRole("alert")).toHaveText("Invalid email or password")
  await expect(page).toHaveURL(/\/login$/)

  await loginViaUi(page, customer.email)
  await expect(page).toHaveURL(/\/dashboard$/)
  await expect(page.getByRole("heading", { name: "Poiščite svoj salon" })).toBeVisible()

  await page.goto("/dashboard/create-salon")
  await expect(page).toHaveURL(/\/dashboard$/)
  await page.goto("/dashboard/services")
  await expect(page).toHaveURL(/\/dashboard$/)
  await expect(page.getByRole("heading", { name: "Poiščite svoj salon" })).toBeVisible()
})
