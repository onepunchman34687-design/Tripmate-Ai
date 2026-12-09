import { CURRENCIES } from '../types/travel'
import type { TripDraft } from '../types/travel'

export type TripField = 'from' | 'destination' | 'start' | 'end' | 'travellers' | 'budget' | 'currency'
export type TripErrors = Partial<Record<TripField, string>>

export const MAX_TRIP_DAYS = 30
export const MAX_TRAVELLERS = 30
export const MAX_BUDGET = 100_000_000
export const DEFAULT_PLANNING_DAYS = 3

export function tripDays(start: string, end: string): number | null {
  if (!start || !end) return null
  const startTime = Date.parse(`${start}T00:00:00Z`)
  const endTime = Date.parse(`${end}T00:00:00Z`)
  if (Number.isNaN(startTime) || Number.isNaN(endTime) || endTime <= startTime) return null
  const days = Math.round((endTime - startTime) / 86_400_000)
  return days >= 1 && days <= MAX_TRIP_DAYS ? days : null
}

export function validateTripDraft(draft: TripDraft): TripErrors {
  const errors: TripErrors = {}
  const from = draft.from.trim()
  const destination = draft.destination.trim()

  if (from.length < 2 || from.length > 100) errors.from = 'Enter a starting point with 2 to 100 characters.'
  if (destination.length < 2 || destination.length > 100) {
    errors.destination = 'Enter a destination with 2 to 100 characters.'
  }

  if (Boolean(draft.start) !== Boolean(draft.end)) {
    errors.end = 'Add both dates, or leave both dates empty.'
  } else if (draft.start && draft.end) {
    const startTime = Date.parse(`${draft.start}T00:00:00Z`)
    const endTime = Date.parse(`${draft.end}T00:00:00Z`)
    if (Number.isNaN(startTime) || Number.isNaN(endTime)) {
      errors.start = 'Use valid dates.'
    } else if (endTime <= startTime) {
      errors.end = 'The return date must be after the departure date.'
    } else if ((endTime - startTime) / 86_400_000 > MAX_TRIP_DAYS) {
      errors.end = `Trips can be at most ${MAX_TRIP_DAYS} days in this version.`
    }
  }

  if (!Number.isInteger(draft.travellers) || draft.travellers < 1 || draft.travellers > MAX_TRAVELLERS) {
    errors.travellers = `Enter a whole number of travellers from 1 to ${MAX_TRAVELLERS}.`
  }

  if (!Number.isFinite(draft.budget) || draft.budget <= 0 || draft.budget > MAX_BUDGET) {
    errors.budget = 'Enter a budget above 0 and below 100,000,000.'
  }

  if (!CURRENCIES.includes(draft.currency)) errors.currency = 'Choose INR, USD, EUR or GBP.'

  return errors
}

export function hasErrors(errors: TripErrors): boolean {
  return Object.keys(errors).length > 0
}
