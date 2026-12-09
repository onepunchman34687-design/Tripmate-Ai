import { describe, expect, it, vi } from 'vitest'
import { ApiError, apiJson, kindForStatus, messageForApiError } from './api'

describe('api error handling', () => {
  it('maps backend statuses to distinct kinds', () => {
    expect(kindForStatus(503, 'AI itinerary generation is not configured.')).toBe('ai_not_configured')
    expect(kindForStatus(502, 'AI providers could not generate a valid itinerary.')).toBe('provider')
    expect(kindForStatus(422, 'Enter both dates')).toBe('client')
  })

  it('explains missing AI keys as configuration, not a network failure', () => {
    const error = new ApiError('Itinerary generation is not configured.', 503, 'ai_not_configured')
    expect(messageForApiError(error)).toContain('not configured')
    expect(messageForApiError(error)).not.toContain('Could not reach')
  })

  it('keeps connection errors distinct and tells the user the URL', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))
    await expect(apiJson('/api/planner/itineraries')).rejects.toMatchObject({ kind: 'connection', status: 0 })
    try {
      await apiJson('/api/planner/itineraries')
    } catch (error) {
      expect(messageForApiError(error)).toContain('Could not reach the TripMate API')
      expect(messageForApiError(error)).toContain('Your trip details are unchanged')
    }
  })

  it('maps a 503 response body to ai_not_configured', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: false,
      status: 503,
      json: async () => ({ detail: 'AI itinerary generation is not configured. Add your Gemini or Groq key in the API settings.' }),
    }))
    await expect(apiJson('/api/planner/itineraries')).rejects.toMatchObject({ kind: 'ai_not_configured', status: 503 })
  })

  it('maps a 502 response body to provider failure', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: false,
      status: 502,
      json: async () => ({ detail: 'AI providers could not generate a valid itinerary. Your trip details are unchanged. Please retry.' }),
    }))
    await expect(apiJson('/api/planner/itineraries')).rejects.toMatchObject({ kind: 'provider', status: 502 })
  })
})
