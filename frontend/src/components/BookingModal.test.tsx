import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import BookingModal from './BookingModal'
import { draftFixture, estimateFixture } from '../test/fixtures'
import type { TripDraft } from '../types/travel'

vi.mock('../lib/api', () => ({
  apiJson: vi.fn((url: string) =>
    Promise.resolve(url.includes('budget') ? estimateFixture() : { results: [] }),
  ),
  messageForApiError: (_error: unknown, fallback: string) => fallback,
}))

vi.mock('./DestinationHotels', () => ({ default: () => null }))
vi.mock('./DestinationTransport', () => ({ default: () => null }))

vi.mock('./TravelSearchLinks', () => ({
  default: ({ trip }: { trip: TripDraft }) => (
    <p data-testid="search-links">{`${trip.from}>${trip.destination}|${trip.start}|${trip.end}|${trip.travellers}`}</p>
  ),
}))

describe('BookingModal details', () => {
  it('shows trip details and a rough estimate after dates are chosen', async () => {
    const onGenerateItinerary = vi.fn()
    render(
      <BookingModal
        name="Jim Corbett National Park"
        region="Uttarakhand, India"
        trip={draftFixture({ from: '', destination: '', start: '', end: '' })}
        onGenerateItinerary={onGenerateItinerary}
        onClose={vi.fn()}
      />,
    )

    expect(screen.getByRole('heading', { name: 'Book Jim Corbett National Park' })).toBeTruthy()
    expect(screen.getByText('Select check-in and check-out dates to see a rough planning estimate for this trip.')).toBeTruthy()
    expect(screen.getByText('Enter your starting city to load travel search links for this route.')).toBeTruthy()

    fireEvent.change(screen.getByLabelText('Travelling from'), { target: { value: 'Delhi' } })
    fireEvent.change(screen.getByLabelText('Check-in'), { target: { value: '2027-02-01' } })
    fireEvent.change(screen.getByLabelText('Check-out'), { target: { value: '2027-02-04' } })
    fireEvent.change(screen.getByLabelText('Travellers'), { target: { value: '3' } })

    await waitFor(() => expect(screen.getByText(/Rough estimate ₹18,000 for 3 day\(s\)/)).toBeTruthy())
    expect(screen.getByText(/Stay about ₹5,000/)).toBeTruthy()
    expect(screen.getByTestId('search-links').textContent).toBe('Delhi>Jim Corbett National Park|2027-02-01|2027-02-04|3')
    expect(screen.getAllByText('2027-02-01 to 2027-02-04 · 3 nights').length).toBeGreaterThan(0)

    fireEvent.click(screen.getByRole('button', { name: 'Generate itinerary' }))
    expect(onGenerateItinerary).toHaveBeenCalledWith(expect.objectContaining({
      from: 'Delhi',
      destination: 'Jim Corbett National Park',
      start: '2027-02-01',
      end: '2027-02-04',
      travellers: 3,
    }))
  })
})
