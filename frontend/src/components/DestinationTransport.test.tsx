import { render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import DestinationTransport from './DestinationTransport'
import { apiJson } from '../lib/api'

vi.mock('../lib/api', () => ({
  apiJson: vi.fn(() =>
    Promise.resolve({
      airports: [
        {
          iata: 'GOI',
          name: 'Goa Dabolim Airport',
          city: 'Dabolim',
          country: 'IN',
          distance_km: 4.2,
          book_url: 'https://www.google.com/travel/flights?q=Flights%20from%20Pune%20to%20Dabolim%20(GOI)',
          book_provider: 'Google Flights',
        },
      ],
      railway_stations: [
        {
          name: 'Madgaon Junction',
          distance_km: 28.4,
          book_url: 'https://www.irctc.co.in/nget/train-search',
          book_provider: 'IRCTC',
          book_note: 'Enter Pune to Goa on IRCTC to check trains and fares.',
        },
      ],
      disclaimer: 'Book now opens an external provider search page.',
    }),
  ),
}))

describe('DestinationTransport', () => {
  it('lists nearby airports and railway stations with Book now links', async () => {
    render(<DestinationTransport destination="Goa" origin="Pune" latitude={15.2993} longitude={74.124} />)

    await waitFor(() => expect(screen.getByText('Goa Dabolim Airport')).toBeTruthy())
    expect(screen.getByText('Madgaon Junction')).toBeTruthy()
    expect(screen.getByLabelText('Nearby airports')).toBeTruthy()
    expect(screen.getByLabelText('Nearby railway stations')).toBeTruthy()

    const links = screen.getAllByRole('link', { name: /Book now/ })
    expect(links).toHaveLength(2)
    expect(links[0].getAttribute('href')).toContain('google.com/travel/flights')
    expect(links[1].getAttribute('href')).toContain('irctc.co.in')

    expect(apiJson).toHaveBeenCalledWith(
      expect.stringContaining('/api/destinations/transport?q=Goa&origin=Pune&latitude=15.2993&longitude=74.124'),
      expect.anything(),
      expect.anything(),
    )
  })
})
