import { expect, test, type Page } from "@playwright/test"
import { PASSWORD, loginViaUi, uniqueEmail } from "./support"

async function registerCustomer(page: Page, email: string) {
  await page.goto("/register")
  await page.getByLabel("I am a").selectOption("customer")
  await page.getByLabel("First name").fill("Maja")
  await page.getByLabel("Last name").fill("Novak")
  await page.getByLabel("Email").fill(email)
  await page.getByLabel("Password").fill(PASSWORD)
  await page.getByRole("button", { name: "Create account" }).click()
}

test("stranka se registrira, prijavi in po osvežitvi strani ostane prijavljena", async ({ page }) => {
  const email = uniqueEmail("stranka")

  await registerCustomer(page, email)
  await expect(page).toHaveURL(/\/login$/)

  await registerCustomer(page, email)
  await expect(page.getByRole("alert")).toHaveText("Email already exists")

  await loginViaUi(page, email)
  await expect(page).toHaveURL(/\/dashboard$/)
  await expect(page.getByRole("heading", { name: "Poiščite svoj salon" })).toBeVisible()

  await page.reload()
  await expect(page).toHaveURL(/\/dashboard$/)
  await expect(page.getByRole("heading", { name: "Poiščite svoj salon" })).toBeVisible()
})
