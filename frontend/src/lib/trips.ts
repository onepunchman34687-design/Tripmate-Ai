import { CURRENCIES, TRAVEL_STYLES } from '../types/travel'
import type { Currency, ItineraryProposal, Place, TravelStyle, Trip } from '../types/travel'

export const TRIP_STORAGE_KEY = 'tripmate.trips.v1'

function isCurrency(value: unknown): value is Currency {
  return typeof value === 'string' && CURRENCIES.includes(value as Currency)
}

function isStyle(value: unknown): value is TravelStyle {
  return typeof value === 'string' && TRAVEL_STYLES.includes(value as TravelStyle)
}

function placeFrom(value: unknown): Place | null {
  if (!value || typeof value !== 'object') return null
  const candidate = value as Partial<Place>
  if (
    typeof candidate.name !== 'string' ||
    typeof candidate.latitude !== 'number' ||
    typeof candidate.longitude !== 'number' ||
    !Number.isFinite(candidate.latitude) ||
    !Number.isFinite(candidate.longitude) ||
    Math.abs(candidate.latitude) > 90 ||
    Math.abs(candidate.longitude) > 180
  ) {
    return null
  }
  return {
    name: candidate.name,
    label: typeof candidate.label === 'string' ? candidate.label : '',
    latitude: candidate.latitude,
    longitude: candidate.longitude,
  }
}

function itineraryFrom(value: unknown): ItineraryProposal | null {
  if (!value || typeof value !== 'object') return null
  const candidate = value as Partial<ItineraryProposal>
  if (!Array.isArray(candidate.days) || candidate.days.length === 0) return null
  if (typeof candidate.duration_days !== 'number') return null
  return candidate as ItineraryProposal
}

/**
 * Normalize a stored trip. Older local and Supabase records lack currency,
 * coordinates and itineraries, so every new field has a safe fallback.
 */
export function normalizeTrip(raw: unknown): Trip {
  const value = (raw ?? {}) as Record<string, unknown>
  return {
    id: typeof value.id === 'string' && value.id ? value.id : crypto.randomUUID(),
    from: typeof value.from === 'string' ? value.from : '',
    destination: typeof value.destination === 'string' ? value.destination : '',
    start: typeof value.start === 'string' ? value.start : '',
    end: typeof value.end === 'string' ? value.end : '',
    travellers: typeof value.travellers === 'number' ? value.travellers : 1,
    budget: typeof value.budget === 'number' ? value.budget : 0,
    style: isStyle(value.style) ? value.style : 'Balanced',
    interests: Array.isArray(value.interests)
      ? value.interests.filter((interest): interest is string => typeof interest === 'string')
      : [],
    created: typeof value.created === 'string' ? value.created : new Date().toISOString(),
    currency: isCurrency(value.currency) ? value.currency : 'INR',
    originCoords: placeFrom(value.origin_coords ?? value.originCoords),
    destinationCoords: placeFrom(value.destination_coords ?? value.destinationCoords),
    itinerary: itineraryFrom(value.itinerary),
  }
}

export function readLocalTrips(): Trip[] {
  try {
    const raw = localStorage.getItem(TRIP_STORAGE_KEY)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed.map(normalizeTrip)
  } catch {
    return []
  }
}

export function writeLocalTrips(trips: Trip[]): void {
  localStorage.setItem(TRIP_STORAGE_KEY, JSON.stringify(trips))
}

/** Insert or replace a trip by id. Returns the next list without mutating input. */
export function upsertLocalTrip(trips: Trip[], item: Trip): Trip[] {
  const existing = trips.some(value => value.id === item.id)
  return existing ? trips.map(value => (value.id === item.id ? item : value)) : [item, ...trips]
}

export type TripRecord = {
  owner_id: string
  title: string
  origin: string
  destination: string
  start_date: string | null
  end_date: string | null
  travellers: number
  budget: number
  currency: Currency
  travel_style: TravelStyle
  trip_data: Trip
  updated_at: string
}

export function tripRecord(item: Trip, ownerId: string): TripRecord {
  return {
    owner_id: ownerId,
    title: item.destination,
    origin: item.from,
    destination: item.destination,
    start_date: item.start || null,
    end_date: item.end || null,
    travellers: item.travellers,
    budget: item.budget,
    currency: item.currency,
    travel_style: item.style,
    trip_data: item,
    updated_at: new Date().toISOString(),
  }
}

/**
 * Replace one day from a regeneration response. Every other day, including
 * user edits, stays exactly as it is.
 */
export function mergeRegeneratedDay(
  current: ItineraryProposal,
  incoming: ItineraryProposal,
  dayNumber: number,
): ItineraryProposal {
  if (incoming.duration_days !== current.duration_days || incoming.days.length !== current.days.length) {
    throw new Error('The AI service returned a different trip length. Keep your current plan and retry.')
  }
  const replacement = incoming.days.find(day => day.day_number === dayNumber)
  if (!replacement) throw new Error(`The AI service did not return day ${dayNumber}. Retry to keep your other days.`)
  return {
    ...current,
    days: current.days.map(day => (day.day_number === dayNumber ? replacement : day)),
  }
}

export function tripDraftFrom(item: Trip) {
  return {
    from: item.from,
    destination: item.destination,
    start: item.start,
    end: item.end,
    travellers: item.travellers,
    budget: item.budget,
    style: item.style,
    interests: item.interests.join(', '),
    currency: item.currency,
    originCoords: item.originCoords,
    destinationCoords: item.destinationCoords,
  }
}
