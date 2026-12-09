import { describe, expect, it } from 'vitest'
import { proposalFixture } from '../test/fixtures'
import { mergeRegeneratedDay, normalizeTrip, tripRecord, upsertLocalTrip } from './trips'
import type { Trip } from '../types/travel'

function savedTrip(overrides: Partial<Trip> = {}): Trip {
  return normalizeTrip({
    id: 'trip-1',
    from: 'Pune',
    destination: 'Goa',
    start: '2027-01-10',
    end: '2027-01-12',
    travellers: 2,
    budget: 30000,
    style: 'Balanced',
    interests: ['food'],
    created: '2026-12-09T00:00:00.000Z',
    itinerary: proposalFixture({ duration_days: 2 }),
    ...overrides,
  })
}

describe('normalizeTrip', () => {
  it('loads legacy trips without currency, coordinates or itinerary', () => {
    const legacy = normalizeTrip({ from: 'Pune', destination: 'Goa', travellers: 2, budget: 20000 })
    expect(legacy.currency).toBe('INR')
    expect(legacy.style).toBe('Balanced')
    expect(legacy.originCoords).toBeNull()
    expect(legacy.destinationCoords).toBeNull()
    expect(legacy.itinerary).toBeNull()
    expect(legacy.id).toBeTruthy()
  })

  it('drops invalid coordinates and itineraries', () => {
    const trip = normalizeTrip({
      from: 'Pune',
      destination: 'Goa',
      destination_coords: { name: 'Goa', latitude: 100, longitude: 74 },
      itinerary: { days: [] },
    })
    expect(trip.destinationCoords).toBeNull()
    expect(trip.itinerary).toBeNull()
  })

  it('keeps a saved itinerary and selected coordinates', () => {
    const trip = savedTrip({ destinationCoords: { name: 'Goa', label: 'Goa, India', latitude: 15.3, longitude: 74.1 } })
    expect(trip.itinerary?.days).toHaveLength(2)
    expect(trip.destinationCoords?.latitude).toBe(15.3)
  })
})

describe('upsertLocalTrip', () => {
  it('inserts a new trip at the front', () => {
    const first = savedTrip()
    const second = savedTrip({ id: 'trip-2', destination: 'Jaipur' })
    const next = upsertLocalTrip([first], second)
    expect(next.map(item => item.id)).toEqual(['trip-2', 'trip-1'])
  })

  it('replaces a trip with the same id without mutating the input', () => {
    const first = savedTrip()
    const updated = { ...first, destination: 'Mumbai' }
    const next = upsertLocalTrip([first], updated)
    expect(next[0].destination).toBe('Mumbai')
    expect(first.destination).toBe('Goa')
  })
})

describe('tripRecord', () => {
  it('maps a trip to the Supabase row and keeps the itinerary in trip_data', () => {
    const item = savedTrip()
    const row = tripRecord(item, 'user-1')
    expect(row.owner_id).toBe('user-1')
    expect(row.title).toBe('Goa')
    expect(row.start_date).toBe('2027-01-10')
    expect(row.currency).toBe('INR')
    expect(row.trip_data.itinerary?.days).toHaveLength(2)
    expect(row.updated_at).toBeTruthy()
  })
})

describe('mergeRegeneratedDay', () => {
  it('replaces only the requested day and keeps user edits on other days', () => {
    const current = proposalFixture()
    const edited = {
      ...current,
      days: current.days.map(day => (day.day_number === 2 ? { ...day, title: 'My edited title' } : day)),
    }
    const incoming = proposalFixture({
      days: proposalFixture().days.map(day =>
        day.day_number === 1 ? { ...day, title: 'Fresh day one suggestions' } : day,
      ),
    })
    const merged = mergeRegeneratedDay(edited, incoming, 1)
    expect(merged.days[0].title).toBe('Fresh day one suggestions')
    expect(merged.days[1].title).toBe('My edited title')
  })

  it('rejects a response with a different trip length', () => {
    const current = proposalFixture()
    const incoming = proposalFixture({ duration_days: 3, days: [...proposalFixture().days, proposalFixture().days[0]] })
    expect(() => mergeRegeneratedDay(current, incoming, 1)).toThrow(/different trip length/i)
  })

  it('rejects a response that omits the requested day', () => {
    const current = proposalFixture()
    const incoming = proposalFixture({ days: [proposalFixture().days[0], proposalFixture().days[0]] })
    expect(() => mergeRegeneratedDay(current, incoming, 2)).toThrow(/did not return day 2/)
  })
})
