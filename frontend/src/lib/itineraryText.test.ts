import { describe, expect, it } from 'vitest'
import { itineraryToText } from './itineraryText'
import type { ItineraryProposal } from '../types/travel'

describe('itineraryToText', () => {
  it('includes destination, days, and rough-estimate note', () => {
    const proposal = {
      destination: 'Jaipur',
      overview: 'A short plan.',
      duration_days: 1,
      days: [{ day_number: 1, title: 'Old city', activities: [{ time_of_day: 'morning', title: 'Fort', description: 'Visit.', duration_minutes: 90 }], food_recommendations: [{ dish: 'Kachori', description: 'Try it.' }], travel_suggestion: 'Walk.' }],
      estimated_expenses: [],
      estimated_total: 5000,
      estimated_per_person: 2500,
      daily_average: 5000,
      travel_suggestions: ['Carry water.'],
      currency: 'INR',
      provider: 'Gemini',
      model: 'test',
      generated_at: '2026-01-01T00:00:00Z',
      disclaimer: 'd',
    } as unknown as ItineraryProposal
    const text = itineraryToText(proposal)
    expect(text).toContain('Jaipur')
    expect(text).toContain('Day 1: Old city')
    expect(text).toContain('Rough estimate: 5000 INR')
    expect(text).toContain('AI suggestions')
  })
})
