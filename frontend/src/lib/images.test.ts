import { describe, it, expect } from "vitest"
import { resolveImageUrl } from "./images"

describe("resolveImageUrl", () => {
  it("returns null when there is no image", () => {
    expect(resolveImageUrl(null)).toBeNull()
    expect(resolveImageUrl(undefined)).toBeNull()
    expect(resolveImageUrl("")).toBeNull()
  })

  it("returns absolute http and https URLs unchanged", () => {
    expect(resolveImageUrl("https://cdn.example.com/a.png")).toBe("https://cdn.example.com/a.png")
    expect(resolveImageUrl("HTTP://cdn.example.com/a.png")).toBe("HTTP://cdn.example.com/a.png")
  })

  it("returns data URLs unchanged", () => {
    expect(resolveImageUrl("data:image/png;base64,AAAA")).toBe("data:image/png;base64,AAAA")
  })

  it("prefixes relative upload paths with the image server", () => {
    expect(resolveImageUrl("/uploads/salons/a.png")).toMatch(/^https?:\/\/[^/]+\/uploads\/salons\/a\.png$/)
    expect(resolveImageUrl("uploads/salons/a.png")).toMatch(/^https?:\/\/[^/]+\/uploads\/salons\/a\.png$/)
  })
})
