const API_BASE = import.meta.env.VITE_API_BASE_URL || "http://localhost:3000/api/v1"

export class ApiError extends Error {
  status: number

  constructor(message: string, status: number) {
    super(message)
    this.name = "ApiError"
    this.status = status
  }
}

export async function apiFetch<T>(
  path: string,
  init: RequestInit & { accessToken?: string | null } = {}
): Promise<T> {
  const { accessToken, headers, ...rest } = init
  const isFormData = typeof FormData !== "undefined" && rest.body instanceof FormData
  const res = await fetch(`${API_BASE}${path}`, {
    credentials: "include",
    headers: {
      ...(!isFormData ? { "Content-Type": "application/json" } : {}),
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      ...headers,
    },
    ...rest,
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    const message = (data as { message?: string }).message ?? `Request failed (${res.status})`
    if (res.status === 403 && /token has expired/i.test(message) && typeof window !== "undefined") {
      window.dispatchEvent(new Event("nailbabe:session-expired"))
    }
    throw new ApiError(message, res.status)
  }
  return data as T
}

export interface InviteArtistPayload {
  email: string
  first_name: string
  last_name: string
}

export interface AcceptInvitationPayload {
  token: string
  password: string
  display_name: string
  bio?: string
  experience_years?: number
  specialty?: string
}

export interface SalonCategory {
  id: number
  name: string
}

export interface SalonRegion {
  id: number
  name: string
}

export interface SalonSummary {
  id: string
  name: string
  image_url: string
  category_name: string
  region_id: number
}

export interface SalonArtist {
  id: string
  display_name: string | null
  specialty: string | null
  bio: string | null
  experience_years: number | null
}

export interface SalonService {
  id: string
  name: string
  duration_minutes: number
  price: string
  category_id: number
  category_name: string
}

export interface CreateServicePayload {
  name: string
  duration_minutes: number
  price: number
  category_id: number
}

export interface SalonProfile {
  id: string
  name: string
  description: string | null
  category_id: number | null
  category_name: string | null
  region_id: number | null
  region_name: string | null
  address: string | null
  city: string | null
  postal_code: string | null
  phone: string | null
  email: string | null
  instagram: string | null
  image_url: string | null
  artists: SalonArtist[]
  services: SalonService[]
}

export interface CreateSalonPayload {
  name: string
  description: string
  category_id: number
  region_id: number
  address: string
  city: string
  postal_code: string
  phone: string
  email: string
  instagram: string
  image?: File
}

export function getMySalon(accessToken: string) {
  return apiFetch<{ salon: SalonSummary | null }>("/salons/my-salon", {
    accessToken,
  })
}

export function getSalonProfile(id: string, accessToken: string) {
  return apiFetch<{ salon: SalonProfile }>(`/salons/${encodeURIComponent(id)}`, {
    accessToken,
  })
}

export function getMySalonServices(accessToken: string) {
  return apiFetch<{ services: SalonService[] }>("/salons/my-salon/services", {
    accessToken,
  })
}

export function createService(payload: CreateServicePayload, accessToken: string) {
  return apiFetch<{ message: string; service: SalonService }>("/salons/my-salon/services", {
    method: "POST",
    body: JSON.stringify(payload),
    accessToken,
  })
}

export function getSalonCategories() {
  return apiFetch<{ categories: SalonCategory[] }>("/salons/categories")
}

export function getSalonRegions() {
  return apiFetch<{ regions: SalonRegion[] }>("/salons/regions")
}

export function createSalon(payload: CreateSalonPayload, accessToken: string) {
  const { image, ...salonFields } = payload
  const formData = new FormData()
  Object.entries(salonFields).forEach(([key, value]) => {
    formData.append(key, String(value))
  })
  if (image) formData.append("image", image)

  return apiFetch<{ message: string; salon: SalonSummary }>("/salons/create-salon", {
    method: "POST",
    body: formData,
    accessToken,
  })
}

export function inviteNailArtist(payload: InviteArtistPayload, accessToken: string) {
  return apiFetch<{ message: string; email: string; expires_at: string }>(
    "/users/invite-nail-artist",
    { method: "POST", body: JSON.stringify(payload), accessToken }
  )
}

export function acceptInvitation(payload: AcceptInvitationPayload) {
  return apiFetch<{ message: string }>("/users/accept-invitation", {
    method: "POST",
    body: JSON.stringify(payload),
  })
}
