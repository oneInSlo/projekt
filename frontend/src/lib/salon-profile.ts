import { ApiError, type SalonProfile } from "./api"

export function formatSalonAddress(salon: Pick<SalonProfile, "address" | "postal_code" | "city">) {
  const street = salon.address?.trim()
  const place = [salon.postal_code?.trim(), salon.city?.trim()].filter(Boolean).join(" ")
  const parts = [street, place].filter(Boolean)
  return parts.length ? parts.join(", ") : null
}

export function isNotFoundError(error: unknown) {
  return error instanceof ApiError && (error.status === 400 || error.status === 404)
}
