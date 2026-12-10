import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import DestinationDetailModal from './DestinationDetailModal'
import TripMap from './TripMap'

vi.mock('react-leaflet', () => ({
  MapContainer: ({ children }: { children: React.ReactNode }) => <div data-testid="leaflet-map">{children}</div>,
  TileLayer: () => null,
  Marker: ({ children }: { children?: React.ReactNode; eventHandlers?: { click?: () => void } }) => (
    <div>{children}</div>
  ),
  Polyline: () => null,
  CircleMarker: () => null,
  Popup: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
  useMap: () => ({ setView: vi.fn(), fitBounds: vi.fn(), getZoom: () => 9 }),
}))

vi.mock('leaflet', () => ({
  default: {
    divIcon: () => ({}),
    latLng: (lat: number, lng: number) => ({ lat, lng }),
    latLngBounds: () => ({ pad: () => ({}) }),
  },
}))

const placesPayload = {
  results: [
    {
      id: 'way/1',
      name: 'City Palace',
      category: 'museum',
      kind: 'attraction',
      latitude: 26.925,
      longitude: 75.823,
      description: 'Palace museum in Jaipur.',
      address: 'Jaipur, Rajasthan',
      website: 'https://example.org/palace',
      image_url: null,
      osm_url: 'https://www.openstreetmap.org/way/1',
    },
    {
      id: 'node/2',
      name: 'Old Cafe',
      category: 'cafe',
      kind: 'restaurant',
      latitude: 26.93,
      longitude: 75.83,
      description: 'Small cafe.',
      address: null,
      website: null,
      image_url: 'https://upload.wikimedia.org/cafe.jpg',
      osm_url: 'https://www.openstreetmap.org/node/2',
    },
  ],
}

function stubFetch(overrides: { places?: unknown; photos?: unknown } = {}) {
  const fetchMock = vi.fn(async (url: unknown) => {
    const text = String(url)
    if (text.includes('/api/routes/drive')) {
      return {
        ok: true,
        status: 200,
        json: async () => ({
          distance_meters: 850000,
          duration_seconds: 68400,
          geometry: { type: 'LineString', coordinates: [[73.85, 18.52], [75.79, 26.91]] },
        }),
      }
    }
    if (text.includes('/api/places/nearby')) {
      const places = overrides.places
      if (places instanceof Error) throw places
      return { ok: true, status: 200, json: async () => places ?? placesPayload }
    }
    if (text.includes('/api/photos/destination')) {
      const photos = overrides.photos
      if (photos instanceof Error) throw photos
      return {
        ok: true,
        status: 200,
        json: async () =>
          photos ?? {
            provider: 'Wikimedia Commons',
            attribution: 'Photos by Wikimedia Commons contributors',
            attribution_url: 'https://commons.wikimedia.org/',
            results: [
              {
                title: 'Jaipur skyline',
                image_url: 'https://upload.wikimedia.org/jaipur.jpg',
                thumb_url: 'https://upload.wikimedia.org/jaipur-thumb.jpg',
                source_url: 'https://commons.wikimedia.org/wiki/File:Jaipur.jpg',
                description: 'General destination image. It may not show a specific venue.',
                is_general: true,
              },
            ],
          },
      }
    }
    if (text.includes('/api/weather/forecast')) return { ok: true, status: 200, json: async () => ({ daily: { time: [] } }) }
    if (text.includes('/api/destinations/search')) {
      return {
        ok: true,
        status: 200,
        json: async () => ({ results: [{ name: 'Jaipur', label: 'Jaipur, India', latitude: 26.91, longitude: 75.79 }] }),
      }
    }
    return { ok: true, status: 200, json: async () => ({}) }
  })
  vi.stubGlobal('fetch', fetchMock as unknown as typeof fetch)
  return fetchMock
}

describe('Destination experience', () => {
  it('syncs list selection to the detail card and shows a neutral photo fallback', async () => {
    stubFetch()
    render(
      <TripMap
        origin={null}
        destination={{ lat: 26.91, lon: 75.79 }}
        destinationLabel="Jaipur"
        days={3}
        travellers={2}
      />,
    )
    await waitFor(() => expect(screen.getAllByText('City Palace').length).toBeGreaterThan(0))
    // First place is selected by default; detail card shows its (missing) photo fallback.
    await waitFor(() => expect(screen.getByLabelText(/Details for City Palace/)).toBeTruthy())
    expect(screen.getByText(/No venue photo is available/)).toBeTruthy()
    expect(screen.getByText(/Palace museum in Jaipur/)).toBeTruthy()
    expect(screen.getByText(/Jaipur, Rajasthan/)).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: /Old Cafe/ }))
    await waitFor(() => expect(screen.getByLabelText(/Details for Old Cafe/)).toBeTruthy())
    expect(screen.getByAltText(/Photo from OpenStreetMap for Old Cafe/)).toBeTruthy()
    expect(screen.getByRole('button', { name: /Old Cafe/ }).getAttribute('aria-pressed')).toBe('true')
  })

  it('destination modal shows name, dates, map, photos, and external hotel links', async () => {
    stubFetch()
    render(
      <DestinationDetailModal
        name="Jaipur"
        place={{ name: 'Jaipur', label: 'Jaipur, India', latitude: 26.91, longitude: 75.79 }}
        startDate="2026-12-20"
        endDate="2026-12-23"
        travellers={2}
        onClose={() => {}}
        onPlan={() => {}}
      />,
    )
    await waitFor(() => expect(screen.getByTestId('leaflet-map')).toBeTruthy())
    expect(screen.getAllByText(/Jaipur, India/).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/2026-12-20 to 2026-12-23/).length).toBeGreaterThan(0)
    await waitFor(() => expect(screen.getByText(/Jaipur skyline/)).toBeTruthy())
    expect(screen.getAllByText(/Photos by Wikimedia Commons contributors/).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/TripMate has not checked live rates/).length).toBeGreaterThan(0)
    const hotelLink = screen.getByRole('link', { name: /Search hotels on Booking\.com/ }) as HTMLAnchorElement
    expect(hotelLink.href).toContain('booking.com')
    expect(hotelLink.href).toContain('Jaipur')
    expect(hotelLink.href).toContain('checkin=2026-12-20')
  })

  it('works when nearby places fail but map and hotels remain', async () => {
    stubFetch({ places: new Error('places down') })
    render(
      <DestinationDetailModal
        name="Jaipur"
        place={{ name: 'Jaipur', latitude: 26.91, longitude: 75.79 }}
        onClose={() => {}}
        onPlan={() => {}}
      />,
    )
    await waitFor(() => expect(screen.getByTestId('leaflet-map')).toBeTruthy())
    await waitFor(() => expect(document.body.textContent).toContain('Could not load nearby attractions'))
    expect(screen.getByText(/Search hotels on Booking\.com/)).toBeTruthy()
  })

  it('shows a neutral photo fallback when destination photos fail', async () => {
    stubFetch({ photos: new Error('down') })
    render(
      <DestinationDetailModal
        name="Jaipur"
        place={{ name: 'Jaipur', latitude: 26.91, longitude: 75.79 }}
        onClose={() => {}}
        onPlan={() => {}}
      />,
    )
    await waitFor(() => expect(document.body.textContent).toContain('Destination photos are unavailable'))
    expect(screen.getByTestId('leaflet-map')).toBeTruthy()
  })

  it('keeps the detail card on a visible place when the filter changes', async () => {
    stubFetch()
    render(
      <TripMap
        origin={null}
        destination={{ lat: 26.91, lon: 75.79 }}
        destinationLabel="Jaipur"
        days={3}
        travellers={2}
      />,
    )
    await waitFor(() => expect(screen.getByLabelText(/Details for City Palace/)).toBeTruthy())
    fireEvent.click(screen.getByRole('button', { name: 'Food' }))
    await waitFor(() => expect(screen.getByLabelText(/Details for Old Cafe/)).toBeTruthy())
    expect(screen.queryByRole('button', { name: /City Palace/ })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Hotels' }))
    await waitFor(() => expect(screen.queryByLabelText(/Details for/)).toBeNull())
    expect(screen.getByText(/No places of this type were returned/)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Attractions' }))
    await waitFor(() => expect(screen.getByLabelText(/Details for City Palace/)).toBeTruthy())
  })
})
