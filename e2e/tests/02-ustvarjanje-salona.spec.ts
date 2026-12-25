import { expect, test } from "@playwright/test"
import { PASSWORD, PNG_IMAGE, loginViaUi, uniqueEmail, uniqueSuffix } from "./support"

test("vodja salona se registrira, ustvari salon s sliko in ga po osvežitvi vidi kot svojega", async ({ page }) => {
  const email = uniqueEmail("vodja")
  const salonName = `E2E Salon ${uniqueSuffix()}`

  await page.goto("/register")
  await page.getByLabel("I am a").selectOption("salon_manager")
  await page.getByLabel("First name").fill("Ana")
  await page.getByLabel("Last name").fill("Kovač")
  await page.getByLabel("Salon name").fill("Ana Nails")
  await page.getByLabel("Email").fill(email)
  await page.getByLabel("Password").fill(PASSWORD)
  await page.getByRole("button", { name: "Create account" }).click()
  await expect(page).toHaveURL(/\/login$/)

  await loginViaUi(page, email)
  await page.getByText("Create your salon").click()
  await expect(page).toHaveURL(/\/dashboard\/create-salon$/)

  await page.getByLabel("Salon name").fill(salonName)
  await page.getByLabel("Description").fill("Gel nohti in nail art v centru mesta.")
  await page.getByLabel("Category").selectOption({ label: "Gel in akrilni nohti" })
  await page.getByLabel("Region").selectOption({ label: "Podravska" })
  await page.getByLabel("City").fill("Maribor")
  await page.getByLabel("Street address").fill("Glavni trg 1")
  await page.getByLabel("Postal code").fill("2000")
  await page.getByLabel("Phone").fill("041 222 333")
  await page.getByLabel("Email").fill("info@ana-nails.test")
  await page.getByLabel("Instagram").fill("@ana_nails")
  await page.locator('input[type="file"]').setInputFiles(PNG_IMAGE)
  await expect(page.getByText(PNG_IMAGE.name)).toBeVisible()
  await page.getByRole("button", { name: "Create salon" }).click()

  await expect(page).toHaveURL(/\/dashboard$/)
  await expect(page.getByText(`Your salon is ${salonName}.`)).toBeVisible()

  await page.reload()
  await expect(page.getByText(`Your salon is ${salonName}.`)).toBeVisible()
  await expect(page.getByText("Create your salon")).toHaveCount(0)
})
