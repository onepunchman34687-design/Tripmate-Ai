const configured = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim().replace(/\/+$/, '')
export const API_BASE_URL = configured || 'http://127.0.0.1:8000'
export const DEFAULT_TIMEOUT_MS = 15000

export type ApiErrorKind = 'connection' | 'timeout' | 'ai_not_configured' | 'provider' | 'client' | 'server' | 'unknown'

export class ApiError extends Error {
  status: number
  kind: ApiErrorKind

  constructor(message: string, status: number, kind: ApiErrorKind = 'unknown') {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.kind = kind
  }
}

function detailFrom(payload: unknown): string {
  if (!payload || typeof payload !== 'object') return ''
  const detail = (payload as { detail?: unknown }).detail
  if (typeof detail === 'string') return detail
  if (Array.isArray(detail)) {
    return detail
      .map(item => {
        if (item && typeof item === 'object' && typeof (item as { msg?: unknown }).msg === 'string') {
          return (item as { msg: string }).msg
        }
        return ''
      })
      .filter(Boolean)
      .join(' ')
  }
  return ''
}

export function kindForStatus(status: number, detail: string): ApiErrorKind {
  const text = detail.toLowerCase()
  if (status === 503 && (text.includes('not configured') || text.includes('no ai provider'))) return 'ai_not_configured'
  if (status === 502) return 'provider'
  if (status === 503) return 'server'
  if (status >= 400 && status < 500) return 'client'
  if (status >= 500) return 'server'
  return 'unknown'
}

export function messageForApiError(error: unknown, fallback = 'The itinerary service failed. Please retry.'): string {
  if (error instanceof ApiError) {
    if (error.kind === 'connection' && !error.message.startsWith('Could not reach')) {
      return `Could not reach the TripMate API at ${API_BASE_URL}. Check that the backend is running, then retry. Your trip details are unchanged.`
    }
    if (error.kind === 'timeout' && !error.message.startsWith('Could not reach')) {
      return 'The request timed out or was cancelled. Check the TripMate API, then retry. Your trip details are unchanged.'
    }
    if (error.kind === 'ai_not_configured') {
      return 'Itinerary generation is not configured. Add a Gemini or Groq key in API settings, or set a server key in the backend. Your trip details are unchanged.'
    }
    if (error.kind === 'provider') {
      return 'The AI service could not create a valid itinerary. Your trip details are unchanged. Please retry.'
    }
    return error.message || fallback
  }
  return error instanceof Error ? error.message : fallback
}

export async function apiJson<T>(path: string, init: RequestInit = {}, timeoutMs = DEFAULT_TIMEOUT_MS, headersOverride?: Record<string, string>): Promise<T> {
  const controller = new AbortController()
  const timer = window.setTimeout(() => controller.abort(), timeoutMs)
  const externalSignal = init.signal
  const forwardAbort = () => controller.abort()
  externalSignal?.addEventListener('abort', forwardAbort, { once: true })
  try {
    const response = await fetch(`${API_BASE_URL}${path}`, { ...init, headers: { ...init.headers, ...headersOverride }, signal: controller.signal })
    const payload = await response.json().catch(() => null)
    if (!response.ok) {
      const detail = detailFrom(payload)
      const kind = kindForStatus(response.status, detail)
      // Keep specific API messages. Map only the two planner cases to clear text.
      if (kind === 'ai_not_configured') {
        throw new ApiError(
          'Itinerary generation is not configured. Add a Gemini or Groq key in API settings, or set a server key in the backend. Your trip details are unchanged.',
          response.status,
          kind,
        )
      }
      if (kind === 'provider') {
        throw new ApiError(
          'The AI service could not create a valid itinerary. Your trip details are unchanged. Please retry.',
          response.status,
          kind,
        )
      }
      throw new ApiError(
        detail || `The TripMate API returned HTTP ${response.status}. Please try again.`,
        response.status,
        kind,
      )
    }
    return payload as T
  } catch (error) {
    if (error instanceof ApiError) throw error
    if (controller.signal.aborted) {
      throw new ApiError(
        `Could not reach the TripMate API at ${API_BASE_URL} (timed out). Check that the backend is running, then retry. Your trip details are unchanged.`,
        0,
        'timeout',
      )
    }
    throw new ApiError(
      `Could not reach the TripMate API at ${API_BASE_URL}. Check that the backend is running, then retry. Your trip details are unchanged.`,
      0,
      'connection',
    )
  } finally {
    window.clearTimeout(timer)
    externalSignal?.removeEventListener('abort', forwardAbort)
  }
}
