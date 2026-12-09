import { render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import TripMap from './TripMap'

vi.mock('react-leaflet', () => ({
  MapContainer: ({ children }: { children: React.ReactNode }) => <div data-testid="leaflet-map">{children}</div>,
  TileLayer: () => null,
  Marker: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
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

const routeOk = {
  ok: true,
  status: 200,
  json: async () => ({
    distance_meters: 850000,
    duration_seconds: 68400,
    geometry: { type: 'LineString', coordinates: [[73.85, 18.52], [74.5, 20], [75.79, 26.91]] },
  }),
}

describe('TripMap', () => {
  function mockApis(routeFetch: () => Promise<unknown>) {
    vi.stubGlobal('fetch', vi.fn(async (url: unknown) => {
      const text = String(url)
      if (text.includes('/api/routes/drive')) return routeFetch()
      if (text.includes('/api/places/nearby')) return { ok: true, status: 200, json: async () => ({ results: [] }) }
      if (text.includes('/api/weather/forecast')) return { ok: true, status: 200, json: async () => ({ daily: { time: [] } }) }
      return { ok: true, status: 200, json: async () => ({}) }
    }))
  }

  it('shows route distance and driving time from the route service', async () => {
    mockApis(async () => routeOk)
    render(
      <TripMap
        origin={{ lat: 18.52, lon: 73.85 }}
        originLabel="Pune"
        destination={{ lat: 26.91, lon: 75.79 }}
        destinationLabel="Jaipur"
        days={3}
        travellers={2}
      />,
    )
    await waitFor(() => expect(document.body.textContent).toContain('850.0 km'))
    await waitFor(() => expect(document.body.textContent).toContain('min driving'))
    expect(document.body.textContent).toContain('OpenStreetMap')
  })

  it('shows a local route error and keeps the map usable', async () => {
    mockApis(async () => ({ ok: false, status: 503, json: async () => ({ detail: 'Route service is temporarily unavailable' }) }))
    render(
      <TripMap
        origin={{ lat: 18.52, lon: 73.85 }}
        originLabel="Pune"
        destination={{ lat: 26.91, lon: 75.79 }}
        destinationLabel="Jaipur"
        days={3}
        travellers={2}
      />,
    )
    await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('Could not load the driving route'))
    expect(screen.getByTestId('leaflet-map')).toBeTruthy()
  })

  it('keeps the route map when nearby places fail', async () => {
    mockApis(async () => routeOk)
    const fetchMock = vi.mocked(fetch)
    fetchMock.mockImplementation((async (url: unknown) => {
      const text = String(url)
      if (text.includes('/api/routes/drive')) return routeOk
      if (text.includes('/api/places/nearby')) throw new Error('places down')
      if (text.includes('/api/weather/forecast')) return { ok: true, status: 200, json: async () => ({ daily: { time: [] } }) }
      return { ok: true, status: 200, json: async () => ({}) }
    }) as typeof fetch)
    render(
      <TripMap
        origin={{ lat: 18.52, lon: 73.85 }}
        originLabel="Pune"
        destination={{ lat: 26.91, lon: 75.79 }}
        destinationLabel="Jaipur"
        days={3}
        travellers={2}
      />,
    )
    await waitFor(() => expect(document.body.textContent).toContain('Could not load nearby attractions'))
    expect(screen.getByTestId('leaflet-map')).toBeTruthy()
  })

  it('shows the nearby error and the route summary only once', async () => {
    const fetchMock = vi.fn(async (url: unknown) => {
      const text = String(url)
      if (text.includes('/api/routes/drive')) return routeOk
      if (text.includes('/api/places/nearby')) throw new Error('places down')
      if (text.includes('/api/weather/forecast')) return { ok: true, status: 200, json: async () => ({ daily: { time: [] } }) }
      return { ok: true, status: 200, json: async () => ({}) }
    }) as unknown as typeof fetch
    vi.stubGlobal('fetch', fetchMock)
    render(
      <TripMap
        origin={{ lat: 18.52, lon: 73.85 }}
        originLabel="Pune"
        destination={{ lat: 26.91, lon: 75.79 }}
        destinationLabel="Jaipur"
        days={3}
        travellers={2}
      />,
    )
    await waitFor(() => expect(document.body.textContent).toContain('850.0 km'))
    await waitFor(() => expect(document.body.textContent).toContain('Could not load nearby attractions'))
    const count = (text: string) => document.body.textContent?.split(text).length ? (document.body.textContent!.split(text).length - 1) : 0
    expect(count('Could not load nearby attractions')).toBe(1)
    expect(count('850.0 km')).toBe(1)
    expect(document.body.textContent).toContain('19 hr 0 min driving')
    expect(count('19 hr 0 min driving')).toBe(1)
  })
})
