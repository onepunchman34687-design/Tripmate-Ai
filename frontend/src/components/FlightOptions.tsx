import { useState } from 'react'
import { Plane } from 'lucide-react'
import { apiJson } from '../lib/api'
import { aiRequestHeaders, readAiSettings } from '../lib/aiSettings'
import type { TripDraft } from '../types/travel'

type Flight = {
  flight_number?: string | null
  airline?: string | null
  status?: string | null
  departure_scheduled?: string | null
  arrival_scheduled?: string | null
}

type FlightResponse = {
  count: number
  flights: Flight[]
  message: string
  disclaimer: string
}

function cleanCode(value: string): string {
  return value.trim().toUpperCase().replace(/[^A-Z]/g, '').slice(0, 3)
}

function formatTime(value: string | null | undefined): string {
  if (!value) return '—'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString()
}

export default function FlightOptions({ trip }: { trip: TripDraft }) {
  const [departure, setDeparture] = useState('')
  const [arrival, setArrival] = useState('')
  const [flightDate, setFlightDate] = useState(trip.start)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState<FlightResponse | null>(null)

  const canSearch = departure.length === 3 && arrival.length === 3

  async function search() {
    if (!canSearch) return
    setLoading(true)
    setError('')
    setResult(null)
    try {
      const settings = readAiSettings()
      const params = new URLSearchParams({
        departure_iata: departure,
        arrival_iata: arrival,
        limit: '8',
      })
      if (flightDate) params.set('flight_date', flightDate)
      const data = await apiJson<FlightResponse>(
        `/api/flights/search?${params.toString()}`,
        { headers: { 'Content-Type': 'application/json', ...aiRequestHeaders(settings) } },
        15000,
      )
      setResult(data)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not load flight options.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <section className="trip-map-section" aria-labelledby="flight-options-heading">
      <header>
        <span><Plane size={16} /></span>
        <div>
          <p>FLIGHT OPTIONS</p>
          <h3 id="flight-options-heading">Check flight schedules</h3>
        </div>
      </header>
      <p>
        Use 3-letter airport codes. TripMate shows schedule and status only. It does not show fares or seats.
      </p>
      <div className="form-row">
        <label>
          From airport
          <input
            value={departure}
            onChange={event => setDeparture(cleanCode(event.target.value))}
            placeholder="DEL"
            aria-label="Departure airport code"
            maxLength={3}
          />
        </label>
        <label>
          To airport
          <input
            value={arrival}
            onChange={event => setArrival(cleanCode(event.target.value))}
            placeholder="BOM"
            aria-label="Arrival airport code"
            maxLength={3}
          />
        </label>
      </div>
      <label>
        Flight date
        <input type="date" value={flightDate} onChange={event => setFlightDate(event.target.value)} aria-label="Flight date" />
      </label>
      <button className="button button-dark" type="button" onClick={search} disabled={!canSearch || loading}>
        {loading ? 'Loading flights…' : 'Search flights'}
      </button>

      {error && <p className="planner-alert" role="alert">{error}</p>}

      {result && (
        <>
          <p className="travel-search-note">{result.message}</p>
          {result.flights.length === 0 ? (
            <p>No flights found for this route and date.</p>
          ) : (
            <ul className="state-trip-places" aria-label="Flight options">
              {result.flights.map((flight, index) => (
                <li key={`${flight.flight_number}-${index}`}>
                  <div className="state-trip-place-body">
                    <strong>{flight.flight_number || 'Flight'} · {flight.airline || 'Airline'}</strong>
                    <small>
                      {flight.status || 'Status unknown'} · Departs {formatTime(flight.departure_scheduled)} · Arrives {formatTime(flight.arrival_scheduled)}
                    </small>
                  </div>
                </li>
              ))}
            </ul>
          )}
          <p className="estimate-source">{result.disclaimer}</p>
        </>
      )}
    </section>
  )
}