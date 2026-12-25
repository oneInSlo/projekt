import { expect, type APIRequestContext, type Page } from "@playwright/test"

export const PASSWORD = "E2eGeslo123!"

const API_URL = `${process.env.E2E_BACKEND_URL ?? "http://localhost:3000"}/api/v1`

export const PNG_IMAGE = {
  name: "salon.png",
  mimeType: "image/png",
  buffer: Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
    "base64",
  ),
}

export function uniqueSuffix() {
  return `${Date.now()}${Math.floor(Math.random() * 1000)}`
}

export function uniqueEmail(prefix: string) {
  return `${prefix}.${uniqueSuffix()}@e2e.nailbabe.test`
}

export async function loginViaUi(page: Page, email: string, password = PASSWORD) {
  await page.goto("/login")
  await page.getByLabel("Email").fill(email)
  await page.getByLabel("Password", { exact: true }).fill(password)
  await page.getByRole("button", { name: "Login" }).click()
}

interface ApiUser {
  email: string
  accessToken: string
}

export async function registerUserViaApi(
  request: APIRequestContext,
  role: "customer" | "salon_manager",
  prefix: string,
): Promise<ApiUser> {
  const email = uniqueEmail(prefix)
  const registerResponse = await request.post(`${API_URL}/users/register`, {
    data: {
      email,
      password: PASSWORD,
      role,
      first_name: "E2E",
      last_name: role === "customer" ? "Stranka" : "Vodja",
      ...(role === "salon_manager" ? { display_name: "E2E vodja" } : {}),
    },
  })
  expect(registerResponse.status()).toBe(201)

  const loginResponse = await request.post(`${API_URL}/users/login`, {
    data: { email, password: PASSWORD },
  })
  expect(loginResponse.ok()).toBeTruthy()
  const { accessToken } = (await loginResponse.json()) as { accessToken: string }
  return { email, accessToken }
}

async function findIdByName(
  request: APIRequestContext,
  path: string,
  key: "categories" | "regions",
  name: string,
) {
  const response = await request.get(`${API_URL}${path}`)
  expect(response.ok()).toBeTruthy()
  const body = (await response.json()) as Record<string, { id: number; name: string }[]>
  const item = body[key].find((entry) => entry.name === name)
  if (!item) throw new Error(`${key}: "${name}" ne obstaja v bazi`)
  return item.id
}

export interface SalonSeed {
  name: string
  categoryName: string
  regionName: string
}

export async function createSalonViaApi(request: APIRequestContext, accessToken: string, salon: SalonSeed) {
  const categoryId = await findIdByName(request, "/salons/categories", "categories", salon.categoryName)
  const regionId = await findIdByName(request, "/salons/regions", "regions", salon.regionName)

  const response = await request.post(`${API_URL}/salons/create-salon`, {
    headers: { Authorization: `Bearer ${accessToken}` },
    multipart: {
      name: salon.name,
      description: "Salon, ustvarjen v E2E-testu.",
      category_id: String(categoryId),
      region_id: String(regionId),
      address: "Testna ulica 1",
      city: "Kranj",
      postal_code: "4000",
      phone: "041 123 456",
      email: "salon@e2e.nailbabe.test",
      instagram: "@e2e_salon",
    },
  })
  expect(response.status()).toBe(201)
  const { salon: created } = (await response.json()) as { salon: { id: string | number } }
  return { id: String(created.id), categoryId }
}

export async function createServiceViaApi(
  request: APIRequestContext,
  accessToken: string,
  service: { name: string; duration_minutes: number; price: number; category_id: number },
) {
  const response = await request.post(`${API_URL}/salons/my-salon/services`, {
    headers: { Authorization: `Bearer ${accessToken}` },
    data: service,
  })
  expect(response.status()).toBe(201)
}
