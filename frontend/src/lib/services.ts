import type { CreateServicePayload } from "./api"

export const MAX_SERVICE_NAME_LENGTH = 150
export const MAX_SERVICE_DURATION = 480

const PRICE_PATTERN = /^\d{1,8}(\.\d{1,2})?$/
const INTEGER_PATTERN = /^\d+$/

const priceFormatter = new Intl.NumberFormat("sl-SI", { style: "currency", currency: "EUR" })

export interface ServiceFormValues {
  name: string
  duration: string
  price: string
  categoryId: string
}

export type ServiceFormErrors = Partial<Record<keyof ServiceFormValues, string>>

export function formatServiceDuration(minutes: number) {
  return `${minutes} min`
}

export function formatServicePrice(price: string | number) {
  const value = Number(price)
  return Number.isFinite(value) ? priceFormatter.format(value) : String(price)
}

export function validateServiceForm(values: ServiceFormValues): {
  errors: ServiceFormErrors
  payload?: CreateServicePayload
} {
  const errors: ServiceFormErrors = {}

  const name = values.name.trim()
  if (!name) {
    errors.name = "Vnesite naziv storitve."
  } else if (name.length > MAX_SERVICE_NAME_LENGTH) {
    errors.name = `Naziv je lahko dolg največ ${MAX_SERVICE_NAME_LENGTH} znakov.`
  }

  const durationText = values.duration.trim()
  const duration = Number(durationText)
  if (!INTEGER_PATTERN.test(durationText) || duration < 1 || duration > MAX_SERVICE_DURATION) {
    errors.duration = `Trajanje mora biti celo število od 1 do ${MAX_SERVICE_DURATION} minut.`
  }

  const priceText = values.price.trim().replace(",", ".")
  if (!PRICE_PATTERN.test(priceText)) {
    errors.price = "Cena mora biti nenegativno število z največ dvema decimalkama."
  }

  const categoryText = values.categoryId.trim()
  const categoryId = Number(categoryText)
  if (!INTEGER_PATTERN.test(categoryText) || categoryId < 1) {
    errors.categoryId = "Izberite kategorijo."
  }

  if (Object.keys(errors).length) return { errors }

  return {
    errors,
    payload: { name, duration_minutes: duration, price: Number(priceText), category_id: categoryId },
  }
}
