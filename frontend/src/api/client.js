/**
 * API client configuration.
 *
 * API_MODE defaults to 'mock'. Set VITE_API_MODE=live to enable real backend calls.
 * Set VITE_API_BASE_URL to the backend origin (e.g. http://localhost:8000) in live mode.
 *
 * No axios. No retry. No auth. No credentials.
 * apiFetch() is a thin fetch() wrapper for live mode only.
 * All mock-mode adapter functions must check API_MODE before calling apiFetch().
 */

export const API_MODE = import.meta.env.VITE_API_MODE ?? 'mock'

export function getApiMode() {
  return API_MODE
}

export function assertMockMode() {
  if (API_MODE !== 'mock') {
    throw new Error(
      `SeatPulse API mode "${API_MODE}" is not implemented for this call. ` +
      'Set VITE_API_MODE=mock or omit the variable to use the mock adapter.'
    )
  }
}

/**
 * Returns the validated backend base URL for live mode.
 * Throws a clear error if VITE_API_BASE_URL is missing.
 */
export function getApiBaseUrl() {
  const base = import.meta.env.VITE_API_BASE_URL
  if (!base) {
    throw new Error(
      'VITE_API_BASE_URL is required in live mode. ' +
      'Set it to the backend origin, e.g. VITE_API_BASE_URL=http://localhost:8000'
    )
  }
  return base.replace(/\/$/, '')
}

/**
 * Thin native fetch() wrapper for live mode.
 * - Preserves HTTP status (does NOT throw on 4xx/5xx — callers handle status).
 * - Throws only on network-level failure (no connection, DNS failure, etc.).
 * - Parses JSON safely; returns null body if response is not JSON.
 * - No retry, no cache, no auth, no credentials.
 *
 * @param {string} path - API path, e.g. '/reservations'
 * @param {RequestInit} options - fetch options
 * @returns {{ status: number, ok: boolean, body: object | null }}
 */
export async function apiFetch(path, options = {}) {
  const base = getApiBaseUrl()
  const url = `${base}${path}`

  let response
  try {
    response = await fetch(url, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers ?? {}),
      },
    })
  } catch (networkError) {
    throw new Error(
      `Network error: could not reach ${url}. ` +
      `Check that the backend is running and VITE_API_BASE_URL is correct. ` +
      `(${networkError.message})`
    )
  }

  let body = null
  const contentType = response.headers.get('content-type') ?? ''
  if (contentType.includes('application/json')) {
    try {
      body = await response.json()
    } catch {
      // Unparseable JSON — leave body null
    }
  }

  return { status: response.status, ok: response.ok, body }
}
