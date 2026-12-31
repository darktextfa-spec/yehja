// Shared provider HTTP helpers. Tokens/passwords are never logged here.

export type FetchFn = (input: string, init?: RequestInit) => Promise<Response>

export interface ProviderHttpResponse {
  status: number
  json: Record<string, unknown> | null
}

/** Thrown only for transport-level failures (timeout/network) — result is uncertain. */
export class ProviderNetworkError extends Error {
  uncertain = true
  constructor(message: string) {
    super(message)
    this.name = 'ProviderNetworkError'
  }
}

export async function providerFetchJson(
  fetchFn: FetchFn,
  url: string,
  init: RequestInit,
  timeoutMs = 30000,
): Promise<ProviderHttpResponse> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  let res: Response
  try {
    res = await fetchFn(url, { ...init, signal: controller.signal })
  } catch (e) {
    // Timeout or network failure: the provider may have processed the request.
    // Callers must treat this as uncertain, never as success or safe-to-retry-blindly.
    throw new ProviderNetworkError(e instanceof Error ? e.message : 'network failure')
  } finally {
    clearTimeout(timer)
  }
  const text = await res.text().catch(() => '')
  let json: Record<string, unknown> | null = null
  if (text) {
    try {
      const parsed = JSON.parse(text) as unknown
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) json = parsed as Record<string, unknown>
    } catch { json = null }
  }
  return { status: res.status, json }
}

interface CachedToken { token: string; expiresAtMs: number }
const tokenCache = new Map<string, CachedToken>()

export function tokenCacheGet(key: string): string | null {
  const hit = tokenCache.get(key)
  if (!hit) return null
  if (Date.now() >= hit.expiresAtMs - 30000) { tokenCache.delete(key); return null }
  return hit.token
}

// Stable fingerprint of the credential material used for a provider token.
// Rotating any credential changes the fingerprint, so a stale cached token is
// never reused after rotation. The raw secret is never stored or logged — only
// this one-way SHA-256 prefix (kept in memory as part of a cache key).
export async function credentialFingerprint(parts: string[]): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(parts.join('|')))
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 16)
}

export function tokenCacheSet(key: string, token: string, expiresInSeconds: number): void {
  const ttl = Number.isFinite(expiresInSeconds) && expiresInSeconds > 0 ? expiresInSeconds : 3600
  tokenCache.set(key, { token, expiresAtMs: Date.now() + ttl * 1000 })
}

export function tokenCacheDelete(key: string): void {
  tokenCache.delete(key)
}

export const asRecord = (v: unknown): Record<string, unknown> =>
  (v && typeof v === 'object' && !Array.isArray(v) ? v as Record<string, unknown> : {})

export const asString = (v: unknown): string | null =>
  (typeof v === 'string' && v.length > 0 ? v : (typeof v === 'number' && Number.isFinite(v) ? String(v) : null))

export const asFiniteNumber = (v: unknown): number | null =>
  (typeof v === 'number' && Number.isFinite(v) ? v : (typeof v === 'string' && /^-?\d+$/.test(v.trim()) ? Number(v.trim()) : null))
