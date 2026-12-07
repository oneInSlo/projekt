import { describe, it, expect } from "vitest"
import { formatServiceDuration, formatServicePrice, validateServiceForm } from "./services"

const validValues = { name: "Gel lak", duration: "60", price: "35", categoryId: "2" }

describe("formatServiceDuration", () => {
  it("formats minutes with the min suffix", () => {
    expect(formatServiceDuration(60)).toBe("60 min")
  })
})

describe("formatServicePrice", () => {
  it("formats a price string from the API in euros", () => {
    expect(formatServicePrice("35.00")).toBe("35,00\u00a0€")
  })

  it("formats a number and keeps two decimals", () => {
    expect(formatServicePrice(12.5)).toBe("12,50\u00a0€")
  })

  it("formats a zero price", () => {
    expect(formatServicePrice("0.00")).toBe("0,00\u00a0€")
  })
})

describe("validateServiceForm", () => {
  it("returns the payload for valid values", () => {
    const result = validateServiceForm({ ...validValues, name: "  Gel lak  " })

    expect(result.errors).toEqual({})
    expect(result.payload).toEqual({ name: "Gel lak", duration_minutes: 60, price: 35, category_id: 2 })
  })

  it("accepts a decimal comma in the price", () => {
    const result = validateServiceForm({ ...validValues, price: "12,5" })

    expect(result.payload?.price).toBe(12.5)
  })

  it.each([
    ["1", 1],
    ["480", 480],
  ])("accepts duration %s", (duration, expected) => {
    expect(validateServiceForm({ ...validValues, duration }).payload?.duration_minutes).toBe(expected)
  })

  it("accepts a zero price and a 150 character name", () => {
    const result = validateServiceForm({ ...validValues, name: "a".repeat(150), price: "0" })

    expect(result.errors).toEqual({})
  })

  it.each(["", "   ", "a".repeat(151)])("rejects the name %j", (name) => {
    const result = validateServiceForm({ ...validValues, name })

    expect(result.payload).toBeUndefined()
    expect(Object.keys(result.errors)).toEqual(["name"])
  })

  it.each(["", "0", "-5", "30.5", "481", "abc"])("rejects the duration %j", (duration) => {
    const result = validateServiceForm({ ...validValues, duration })

    expect(result.payload).toBeUndefined()
    expect(result.errors).toEqual({ duration: "Trajanje mora biti celo število od 1 do 480 minut." })
  })

  it.each(["", "-1", "abc", "10.555", "1000000000"])("rejects the price %j", (price) => {
    const result = validateServiceForm({ ...validValues, price })

    expect(result.payload).toBeUndefined()
    expect(result.errors).toEqual({ price: "Cena mora biti nenegativno število z največ dvema decimalkama." })
  })

  it.each(["", "0", "x"])("rejects the category %j", (categoryId) => {
    const result = validateServiceForm({ ...validValues, categoryId })

    expect(result.payload).toBeUndefined()
    expect(result.errors).toEqual({ categoryId: "Izberite kategorijo." })
  })

  it("reports every invalid field at once", () => {
    const result = validateServiceForm({ name: "", duration: "", price: "", categoryId: "" })

    expect(Object.keys(result.errors).sort()).toEqual(["categoryId", "duration", "name", "price"])
  })
})
