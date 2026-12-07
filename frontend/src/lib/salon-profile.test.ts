import { describe, it, expect } from "vitest"
import { ApiError } from "./api"
import { formatSalonAddress, isNotFoundError } from "./salon-profile"

describe("formatSalonAddress", () => {
  it("joins street, postal code and city", () => {
    expect(formatSalonAddress({ address: "Glavna 1", postal_code: "1000", city: "Ljubljana" }))
      .toBe("Glavna 1, 1000 Ljubljana")
  })

  it("skips missing or blank parts", () => {
    expect(formatSalonAddress({ address: null, postal_code: "1000", city: "Ljubljana" })).toBe("1000 Ljubljana")
    expect(formatSalonAddress({ address: "Glavna 1", postal_code: " ", city: null })).toBe("Glavna 1")
    expect(formatSalonAddress({ address: null, postal_code: null, city: "Maribor" })).toBe("Maribor")
  })

  it("returns null when there is no address data", () => {
    expect(formatSalonAddress({ address: null, postal_code: null, city: null })).toBeNull()
    expect(formatSalonAddress({ address: "", postal_code: " ", city: "" })).toBeNull()
  })
})

describe("isNotFoundError", () => {
  it("returns true for 400 and 404 API errors", () => {
    expect(isNotFoundError(new ApiError("Invalid salon ID", 400))).toBe(true)
    expect(isNotFoundError(new ApiError("Salon not found", 404))).toBe(true)
  })

  it("returns false for server errors and other errors", () => {
    expect(isNotFoundError(new ApiError("Internal server error", 500))).toBe(false)
    expect(isNotFoundError(new ApiError("Unauthorized", 401))).toBe(false)
    expect(isNotFoundError(new Error("Failed to fetch"))).toBe(false)
    expect(isNotFoundError(null)).toBe(false)
  })
})
