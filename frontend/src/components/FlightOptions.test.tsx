import { render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import FlightOptions from './FlightOptions'
import { draftFixture } from '../test/fixtures'

vi.mock('../lib/api', () => ({
  apiJson: vi.fn((path: string) => {
    if (path.startsWith('/api/flights/airport')) {
      const query = new URLSearchParams(path.split('?')[1]).get('q')
      const airport = query === 'Pune'
        ? { iata: 'PNQ', name: 'Pune Airport', city: 'Pune', country: 'IN', latitude: 18.58, longitude: 73.92, distance_km: 5 }
        : { iata: 'JAI', name: 'Jaipur Airport', city: 'Jaipur', country: 'IN', latitude: 26.82, longitude: 75.81, distance_km: 8.4 }
      return Promise.resolve({ airport, note: 'Nearest scheduled-service airport.' })
    }
    if (path.startsWith('/api/flights/search')) {
      return Promise.resolve({
        count: 1,
        flight_date: '2027-01-10',
        message: 'Schedule and status data from AviationStack. No fares or seats are included.',
        disclaimer: 'Times and status can change. Confirm the flight with the airline before you travel.',
        flights: [
          {
            flight_number: '6E 100',
            airline: 'IndiGo',
            status: 'scheduled',
            departure_iata: 'PNQ',
            arrival_iata: 'JAI',
            departure_terminal: '1',
            arrival_terminal: '2',
            departure_scheduled: '2027-01-10T08:00:00+00:00',
            arrival_scheduled: '2027-01-10T10:00:00+00:00',
          },
        ],
      })
    }
    return Promise.reject(new Error(`Unexpected path ${path}`))
  }),
}))

describe('FlightOptions', () => {
  it('finds nearest airports and loads flights automatically from the trip', async () => {
    render(<FlightOptions trip={draftFixture()} />)

    await waitFor(
      () => expect(screen.getByLabelText('Detected airports').textContent).toContain('Pune (PNQ) to Jaipur (JAI)'),
      { timeout: 3000 },
    )
    await waitFor(() => expect(screen.getByText(/6E 100 · IndiGo/)).toBeTruthy(), { timeout: 3000 })
    expect(screen.getByText(/PNQ → JAI · scheduled · Terminal 1 to 2/)).toBeTruthy()
  })
})
