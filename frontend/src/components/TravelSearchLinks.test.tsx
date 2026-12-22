import { render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import TravelSearchLinks from './TravelSearchLinks'
import { draftFixture } from '../test/fixtures'

vi.mock('../lib/api', () => ({
  apiJson: vi.fn().mockResolvedValue({
    live_inventory: false,
    booking_completed: false,
    message: 'These links open external providers as searches. TripMate has not checked prices, schedules, seats, rooms, or availability.',
    disclaimer: 'Following a link does not complete a booking. Confirm all details on the provider site before you pay.',
    results: [
      {
        category: 'Hotels',
        status: 'BOOKING_LINK',
        provider: 'Booking.com',
        url: 'https://www.booking.com/searchresults.html?ss=Jaipur',
        label: 'External search',
        details: 'Jaipur · 2027-01-10 to 2027-01-13 (3 nights) · 2 guests · 1 room',
        note: 'Opens a Booking.com search. Room types, prices, and availability are not checked by TripMate.',
        dates_included: false,
        travellers_included: true,
      },
    ],
  }),
}))

describe('TravelSearchLinks', () => {
  it('shows the not-checked explanation once and keeps the booking disclaimer', async () => {
    render(<TravelSearchLinks trip={draftFixture()} />)
    await waitFor(() => expect(screen.getByText('Hotels')).toBeTruthy())
    expect(screen.getByText('Jaipur · 2027-01-10 to 2027-01-13 (3 nights) · 2 guests · 1 room')).toBeTruthy()
    const text = document.body.textContent ?? ''
    const phrase = 'has not checked prices, schedules, seats, rooms, or availability'
    expect(text.split(phrase).length - 1).toBe(1)
    expect(text).toContain('Following a link does not complete a booking')
    expect(text).not.toContain('These links open other provider sites as searches. TripMate has not checked prices, schedules, seats, rooms, or availability. Following a link')
  })
})
