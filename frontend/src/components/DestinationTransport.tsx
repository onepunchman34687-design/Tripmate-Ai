import { useEffect, useState } from 'react'
import { ExternalLink, Plane, TrainFront } from 'lucide-react'
import { apiJson } from '../lib/api'

type AirportOption = {
  iata: string
  name: string
  city: string
  country: string
  distance_km: number
  book_url: string
  book_provider: string
}

type RailwayOption = {
  name: string
  code?: string
  distance_km: number
  osm_url?: string
  book_url: string
  book_provider: string
  book_note?: string
}

type TransportResponse = {
  airports?: AirportOption[]
  railway_stations?: RailwayOption[]
  railway_note?: string
  message?: string
  disclaimer?: string
}

type Props = {
  destination: string
  origin?: string
  latitude?: number
  longitude?: number
}

export default function DestinationTransport({ destination, origin = '', latitude, longitude }: Props) {
  const place = destination.trim()
  const from = origin.trim()
  const [result, setResult] = useState<{ key: string; data: TransportResponse | null; error: string }>({
    key: '',
    data: null,
    error: '',
  })
  const [attempt, setAttempt] = useState(0)

  const key = place.length >= 2
    ? JSON.stringify([place, from, latitude ?? null, longitude ?? null, attempt])
    : ''

  useEffect(() => {
    if (!key) return
    const controller = new AbortController()
    const params = new URLSearchParams({ q: place })
    if (from) params.set('origin', from)
    if (latitude != null && longitude != null) {
      params.set('latitude', String(latitude))
      params.set('longitude', String(longitude))
    }
    apiJson<TransportResponse>(`/api/destinations/transport?${params.toString()}`, { signal: controller.signal }, 35000)
      .then(data => {
        if (!controller.signal.aborted) setResult({ key, data, error: '' })
      })
      .catch(reason => {
        if (controller.signal.aborted) return
        setResult({
          key,
          data: null,
          error: reason instanceof Error ? reason.message : 'Could not load airports and railway stations.',
        })
      })
    return () => controller.abort()
  }, [attempt, from, key, latitude, longitude, place])

  if (place.length < 2) return null

  const loading = result.key !== key
  const data = result.key === key ? result.data : null
  const error = result.key === key ? result.error : ''
  const airports = data?.airports ?? []
  const stations = data?.railway_stations ?? []

  return (
    <section className="destination-transport" aria-label="Airports and railway stations for this destination">
      <span className="eyebrow"><TrainFront size={13} /> AIRPORTS AND RAILWAY STATIONS</span>
      <h3>How to reach {place}</h3>
      <p>
        These airports and railway stations are near the destination. TripMate has not checked schedules, seats, or
        fares. Book now opens an external provider search page and does not complete a booking.
      </p>

      {loading && <p role="status" className="map-status">Finding airports and railway stations…</p>}
      {error && (
        <div role="alert" className="search-error">
          <span>{error}</span>
          <button type="button" className="text-link" onClick={() => setAttempt(value => value + 1)}>
            Retry transport
          </button>
        </div>
      )}

      {data && !loading && (
        <>
          {airports.length === 0 && stations.length === 0 && (
            <p className="map-status">
              {data.railway_note || `No airports or railway stations were found near ${place}.`}
            </p>
          )}

          {data.railway_note && (airports.length > 0 || stations.length > 0) && (
            <p className="travel-search-note" role="status">{data.railway_note}</p>
          )}

          {airports.length > 0 && (
            <div className="transport-group">
              <strong className="transport-group-title"><Plane size={13} /> Nearby airports</strong>
              <ul className="transport-list" aria-label="Nearby airports">
                {airports.map(airport => (
                  <li className="transport-item" key={airport.iata}>
                    <span className="transport-item-main">
                      <strong>{airport.name}</strong>
                      <small>
                        <span className="transport-code">{airport.iata}</span>
                        {airport.city ? ` ${airport.city}` : ''}
                        {airport.country ? `, ${airport.country}` : ''} · about {Math.round(airport.distance_km)} km
                        from {place}
                      </small>
                    </span>
                    <a className="button button-dark transport-book" href={airport.book_url} target="_blank" rel="noreferrer">
                      Book now <ExternalLink size={12} />
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {stations.length > 0 && (
            <div className="transport-group">
              <strong className="transport-group-title"><TrainFront size={13} /> Nearby railway stations</strong>
              <ul className="transport-list" aria-label="Nearby railway stations">
                {stations.map(station => (
                  <li className="transport-item" key={station.name}>
                    <span className="transport-item-main">
                      <strong>{station.name}</strong>
                      <small>
                        {station.code ? <span className="transport-code">{station.code}</span> : null}
                        {' '}Railway station · about {station.distance_km.toFixed(1)} km from {place}
                      </small>
                      {station.book_note && <small className="travel-link-note">{station.book_note}</small>}
                    </span>
                    <a className="button button-dark transport-book" href={station.book_url} target="_blank" rel="noreferrer">
                      Book now <ExternalLink size={12} />
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <small className="estimate-source">{data.disclaimer}</small>
        </>
      )}
    </section>
  )
}
