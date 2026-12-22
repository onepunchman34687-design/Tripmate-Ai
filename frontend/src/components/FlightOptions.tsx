import { useCallback, useEffect, useState } from 'react'
import { Plane } from 'lucide-react'
import { apiJson } from '../lib/api'
import { aiRequestHeaders, readAiSettings } from '../lib/aiSettings'
import type { TripDraft } from '../types/travel'

type Flight = {
  flight_date?: string | null
  flight_number?: string | null
  airline?: string | null
  status?: string | null
  departure_iata?: string | null
  arrival_iata?: string | null
  departure_airport?: string | null
  arrival_airport?: string | null
  departure_terminal?: string | null
  arrival_terminal?: string | null
  departure_scheduled?: string | null
  arrival_scheduled?: string | null
}

type FlightResponse = {
  count: number
  flight_date?: string | null
  requested_flight_date?: string | null
  date_restricted?: boolean
  flights: Flight[]
  message: string
  disclaimer: string
}

type Airport = {
  iata: string
  name: string
  city: string
  country: string
  latitude: number
  longitude: number
  distance_km: number
}

type AirportResponse = {
  airport: Airport
  note: string
}

function cleanCode(value: string): string {
  return value.trim().toUpperCase().replace(/[^A-Z]/g, '').slice(0, 3)
}

function formatTime(value: string | null | undefined): string {
  if (!value) return '—'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString()
}

function airportLabel(airport?: Airport): string {
  if (!airport) return ''
  return airport.city ? `${airport.city} (${airport.iata})` : `${airport.name} (${airport.iata})`
}

function resolveAirport(place: string, latitude: number | null, longitude: number | null, signal: AbortSignal) {
  const params = new URLSearchParams({ q: place })
  if (latitude !== null && longitude !== null) {
    params.set('latitude', String(latitude))
    params.set('longitude', String(longitude))
  }
  return apiJson<AirportResponse>(`/api/flights/airport?${params.toString()}`, { signal }, 12000)
}

export default function FlightOptions({ trip }: { trip: TripDraft }) {
  const [departure, setDeparture] = useState('')
  const [arrival, setArrival] = useState('')
  const [flightDate, setFlightDate] = useState(trip.start)
  const [airports, setAirports] = useState<{ from?: Airport; to?: Airport }>({})
  const [loading, setLoading] = useState(false)
  const [resolving, setResolving] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState<FlightResponse | null>(null)
  const [attempt, setAttempt] = useState(0)

  const from = trip.from.trim()
  const to = trip.destination.trim()
  const originLat = trip.originCoords?.latitude ?? null
  const originLon = trip.originCoords?.longitude ?? null
  const destinationLat = trip.destinationCoords?.latitude ?? null
  const destinationLon = trip.destinationCoords?.longitude ?? null

  const canSearch = departure.length === 3 && arrival.length === 3

  useEffect(() => {
    if (!trip.start) return
    Promise.resolve().then(() => setFlightDate(trip.start))
  }, [trip.start])

  const runSearch = useCallback(async (depCode: string, arrCode: string, date: string, signal: AbortSignal) => {
    setLoading(true)
    setError('')
    try {
      const settings = readAiSettings()
      const params = new URLSearchParams({
        departure_iata: depCode,
        arrival_iata: arrCode,
        limit: '8',
      })
      if (date) params.set('flight_date', date)
      const data = await apiJson<FlightResponse>(
        `/api/flights/search?${params.toString()}`,
        { signal, headers: { 'Content-Type': 'application/json', ...aiRequestHeaders(settings) } },
        15000,
      )
      if (!signal.aborted) setResult(data)
    } catch (reason) {
      if (signal.aborted) return
      setResult(null)
      setError(reason instanceof Error ? reason.message : 'Could not load flight options.')
    } finally {
      if (!signal.aborted) setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (!from || !to) return
    if (!flightDate) {
      Promise.resolve().then(() => {
        setResult(null)
        setError('')
        setAirports({})
      })
      return
    }
    const controller = new AbortController()
    const timer = window.setTimeout(() => {
      const resolve = async () => {
        setResolving(true)
        setError('')
        try {
          const [fromData, toData] = await Promise.all([
            resolveAirport(from, originLat, originLon, controller.signal),
            resolveAirport(to, destinationLat, destinationLon, controller.signal),
          ])
          if (controller.signal.aborted) return
          setDeparture(fromData.airport.iata)
          setArrival(toData.airport.iata)
          setAirports({ from: fromData.airport, to: toData.airport })
          if (fromData.airport.iata === toData.airport.iata) {
            setResolving(false)
            setResult(null)
            setError('Both places use the same nearest airport. Change the airport codes below and search again.')
            return
          }
          setResolving(false)
          await runSearch(fromData.airport.iata, toData.airport.iata, flightDate, controller.signal)
        } catch (reason) {
          if (controller.signal.aborted) return
          setResolving(false)
          setResult(null)
          setError(reason instanceof Error ? reason.message : 'Could not find the nearest airports.')
        }
      }
      void resolve()
    }, 500)
    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [
    from,
    to,
    flightDate,
    originLat,
    originLon,
    destinationLat,
    destinationLon,
    runSearch,
    attempt,
  ])

  async function search() {
    if (!canSearch) return
    const controller = new AbortController()
    await runSearch(departure, arrival, flightDate, controller.signal)
  }

  const busy = resolving || loading

  return (
    <section className="trip-map-section" aria-labelledby="flight-options-heading">
      <header>
        <span><Plane size={16} /></span>
        <div>
          <p>FLIGHT OPTIONS</p>
          <h3 id="flight-options-heading">Flight schedules for your trip</h3>
        </div>
      </header>
      <p>
        TripMate finds the nearest airports from your trip places and loads schedules automatically when you add a leaving
        date. You can change the 3-letter airport codes. Schedule and status only; no fares or seats.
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
      <button className="button button-dark" type="button" onClick={() => void search()} disabled={!canSearch || busy}>
        {loading ? 'Loading flights…' : 'Search flights'}
      </button>

      {!flightDate && (
        <p className="travel-search-note">Add a leaving date in the trip to load flights automatically.</p>
      )}
      {resolving && <p role="status">Finding nearest airports…</p>}
      {loading && <p role="status">Loading flights…</p>}
      {airports.from && airports.to && canSearch && (
        <p className="travel-search-note" aria-label="Detected airports">
          Nearest airports: {airportLabel(airports.from)} to {airportLabel(airports.to)}. About{' '}
          {airports.from.distance_km.toFixed(0)} km and {airports.to.distance_km.toFixed(0)} km from the trip places.
        </p>
      )}

      {error && (
        <div className="planner-alert" role="alert">
          <span>{error}</span>
          <button type="button" className="text-link" onClick={() => setAttempt(value => value + 1)}>
            Retry flights
          </button>
        </div>
      )}

      {result && (
        <>
          <p className="travel-search-note">
            {result.message}
            {result.flight_date ? ` Date: ${result.flight_date}.` : ''}
          </p>
          {result.flights.length === 0 ? (
            <p>
              No flights found from {departure} to {arrival}
              {result.flight_date ? ` on ${result.flight_date}` : ''}. Change the airports or date and search again.
            </p>
          ) : (
            <ul className="state-trip-places" aria-label="Flight options">
              {result.flights.map((flight, index) => (
                <li key={`${flight.flight_number}-${index}`}>
                  <div className="state-trip-place-body">
                    <strong>{flight.flight_number || 'Flight'} · {flight.airline || 'Airline'}</strong>
                    <small>
                      {flight.departure_iata || departure} → {flight.arrival_iata || arrival} · {flight.status || 'Status unknown'}
                      {flight.departure_terminal ? ` · Terminal ${flight.departure_terminal}` : ''}
                      {flight.arrival_terminal ? ` to ${flight.arrival_terminal}` : ''}
                    </small>
                    <small>
                      Departs {formatTime(flight.departure_scheduled)} · Arrives {formatTime(flight.arrival_scheduled)}
                      {flight.flight_date ? ` · Flies ${flight.flight_date}` : ''}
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
