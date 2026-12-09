import { useCallback, useEffect, useState } from 'react'
import { ApiError, apiJson } from './api'

export type DestinationResult = {
  name: string
  label: string
  latitude: number
  longitude: number
  osm_type?: string | null
}

type SearchResponse = {
  provider: string
  attribution: string
  results: DestinationResult[]
}

export type SearchStatus = 'idle' | 'loading' | 'ready' | 'empty' | 'error'

export type SearchState = {
  status: SearchStatus
  results: DestinationResult[]
  error: string
  attribution: string
}

const CACHE_MS = 5 * 60 * 1000
const MIN_QUERY_LENGTH = 3
const ATTRIBUTION = 'Search results by OpenStreetMap Nominatim (© OpenStreetMap contributors)'
const cache = new Map<string, { at: number; results: DestinationResult[] }>()
const inFlight = new Map<string, Promise<DestinationResult[]>>()

export function clearDestinationCache(): void {
  cache.clear()
  inFlight.clear()
}

export async function fetchDestinations(query: string, signal?: AbortSignal): Promise<DestinationResult[]> {
  const key = query.trim().toLowerCase()
  const cached = cache.get(key)
  if (cached && Date.now() - cached.at < CACHE_MS) return cached.results
  const pending = inFlight.get(key)
  if (pending) return pending

  const request = apiJson<SearchResponse>(
    `/api/destinations/search?q=${encodeURIComponent(query.trim())}`,
    { signal },
    10000,
  )
    .then(payload => {
      const results = Array.isArray(payload.results) ? payload.results : []
      cache.set(key, { at: Date.now(), results })
      return results
    })
    .finally(() => inFlight.delete(key))
  inFlight.set(key, request)
  return request
}

const initialState: SearchState = {
  status: 'idle',
  results: [],
  error: '',
  attribution: ATTRIBUTION,
}

type InternalState = SearchState & { key: string }

/**
 * Debounced, cached destination lookup. Requests are sent only when the field
 * is active and the query has at least three characters.
 */
export function useDestinationSearch(query: string, enabled: boolean, debounceMs = 450) {
  const trimmed = query.trim()
  const active = enabled && trimmed.length >= MIN_QUERY_LENGTH
  const key = trimmed.toLowerCase()
  const [result, setResult] = useState<InternalState>({ ...initialState, key: '' })
  const [attempt, setAttempt] = useState(0)
  const retry = useCallback(() => setAttempt(value => value + 1), [])

  useEffect(() => {
    if (!active) return
    const controller = new AbortController()
    const timer = window.setTimeout(() => {
      setResult({ ...initialState, status: 'loading', key })
      fetchDestinations(trimmed, controller.signal)
        .then(results => {
          if (controller.signal.aborted) return
          setResult({ ...initialState, key, status: results.length ? 'ready' : 'empty', results })
        })
        .catch((error: unknown) => {
          if (controller.signal.aborted) return
          const message =
            error instanceof ApiError ? error.message : 'Destination search failed. Check the TripMate API and retry.'
          setResult({ ...initialState, key, status: 'error', error: message })
        })
    }, debounceMs)
    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [active, key, trimmed, attempt, debounceMs])

  // Cache hits are resolved by fetchDestinations, so render stays pure.
  const state: SearchState = !active
    ? initialState
    : result.key === key
      ? result
      : { ...initialState, status: 'loading' }

  return { ...state, retry }
}
