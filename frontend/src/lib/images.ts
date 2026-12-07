const IMAGE_BASE = import.meta.env.VITE_IMAGE_UPLOAD_URL || "http://localhost:3000"

export function resolveImageUrl(url?: string | null) {
  if (!url) return null
  if (/^https?:\/\//i.test(url)) return url
  if (url.startsWith("data:")) return url
  return `${IMAGE_BASE}${url.startsWith("/") ? "" : "/"}${url}`
}
