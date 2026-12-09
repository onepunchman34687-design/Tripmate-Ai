import { describe, expect, it } from 'vitest'
import { draftFixture } from '../test/fixtures'
import { hasErrors, tripDays, validateTripDraft } from './validation'
import type { Currency } from '../types/travel'

describe('validateTripDraft', () => {
  it('accepts a valid trip', () => {
    expect(validateTripDraft(draftFixture())).toEqual({})
  })

  it('accepts a trip without dates', () => {
    expect(validateTripDraft(draftFixture({ start: '', end: '' }))).toEqual({})
  })

  it('requires both dates when one date is set', () => {
    expect(validateTripDraft(draftFixture({ end: '' })).end).toContain('both dates')
  })

  it('rejects a return date on or before departure', () => {
    expect(validateTripDraft(draftFixture({ end: '2027-01-10' })).end).toContain('after the departure')
  })

  it('rejects trips longer than 30 days', () => {
    expect(validateTripDraft(draftFixture({ start: '2027-01-01', end: '2027-03-01' })).end).toContain('at most 30 days')
  })

  it('rejects traveller counts outside 1 to 30', () => {
    expect(validateTripDraft(draftFixture({ travellers: 0 })).travellers).toBeTruthy()
    expect(validateTripDraft(draftFixture({ travellers: 31 })).travellers).toBeTruthy()
    expect(validateTripDraft(draftFixture({ travellers: 2.5 })).travellers).toBeTruthy()
  })

  it('rejects missing or excessive budgets', () => {
    expect(validateTripDraft(draftFixture({ budget: 0 })).budget).toBeTruthy()
    expect(validateTripDraft(draftFixture({ budget: 100_000_001 })).budget).toBeTruthy()
    expect(validateTripDraft(draftFixture({ budget: Number.NaN })).budget).toBeTruthy()
  })

  it('rejects an unknown currency', () => {
    expect(validateTripDraft(draftFixture({ currency: 'JPY' as Currency })).currency).toBeTruthy()
  })

  it('rejects short locations and reports that errors exist', () => {
    const errors = validateTripDraft(draftFixture({ from: 'P', destination: '' }))
    expect(errors.from).toBeTruthy()
    expect(errors.destination).toBeTruthy()
    expect(hasErrors(errors)).toBe(true)
  })
})

describe('tripDays', () => {
  it('counts nights between the dates', () => {
    expect(tripDays('2027-01-10', '2027-01-13')).toBe(3)
  })

  it('returns null for missing, reversed and excessive ranges', () => {
    expect(tripDays('', '2027-01-13')).toBeNull()
    expect(tripDays('2027-01-13', '2027-01-10')).toBeNull()
    expect(tripDays('2027-01-01', '2027-03-01')).toBeNull()
  })
})
