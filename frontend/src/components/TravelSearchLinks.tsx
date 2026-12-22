import { useEffect, useState } from 'react'
import { apiJson } from '../lib/api'
import type { TripDraft } from '../types/travel'

type TravelLink = {
  category: string
  status: 'BOOKING_LINK' | 'DIRECTIONS' | 'UNAVAILABLE'
  provider: string
  url: string
  information_url?: string
  label: string
  details?: string
  note: string
  dates_included: boolean
  travellers_included: boolean
}

type SearchLinks = {
  live_inventory: false
  booking_completed: false
  message: string
  disclaimer: string
  results: TravelLink[]
}

type Result = { key: string; data: SearchLinks | null; error: string }

export default function TravelSearchLinks({ trip }: { trip: TripDraft }) {
  const [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState<Result>({ key: '', data: null, error: '' })
  const hasLocations = Boolean(trip.from.trim() && trip.destination.trim())
  const key = hasLocations
    ? JSON.stringify([
        trip.from,
        trip.destination,
        trip.start,
        trip.end,
        trip.travellers,
        trip.currency,
        attempt,
      ])
    : ''

  useEffect(() => {
    if (!hasLocations || !key) return
    const controller = new AbortController()
    apiJson<SearchLinks>(
      '/api/travel/search-links',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          origin: trip.from,
          destination: trip.destination,
          start_date: trip.start || null,
          end_date: trip.end || null,
          travellers: trip.travellers,
          currency: trip.currency,
        }),
      },
      10000,
    )
      .then(data => {
        if (!controller.signal.aborted) setResult({ key, data, error: '' })
      })
      .catch(reason => {
        if (controller.signal.aborted) return
        setResult({
          key,
          data: null,
          error: reason instanceof Error ? reason.message : 'Could not load external search links.',
        })
      })
    return () => controller.abort()
  }, [attempt, hasLocations, key, trip.from, trip.destination, trip.start, trip.end, trip.travellers, trip.currency])

  if (!hasLocations) return null

  const loading = result.key !== key
  const data = result.key === key ? result.data : null
  const error = result.key === key ? result.error : ''

  return (
    <section className="travel-search-links" aria-label="External travel searches">
      <span className="eyebrow">KEEP PLANNING</span>
      <h3>External travel searches</h3>
      <p>
        These links open other provider sites as searches. TripMate has not checked prices, schedules, seats, rooms, or
        availability.
      </p>
      {loading && <p role="status">Loading provider links…</p>}
      {error && (
        <div role="alert" className="search-error">
          <span>{error}</span>
          <button type="button" className="text-link" onClick={() => setAttempt(value => value + 1)}>
            Retry links
          </button>
        </div>
      )}
      {data && (
        <>
          <div className="travel-provider-list">
            {data.results.map(item => (
              <div className="travel-link-item" key={item.category}>
                <span>
                  <strong>{item.category}</strong>
                  {item.details && <small className="travel-link-details">{item.details}</small>}
                  <small>
                    {item.label} · {item.provider}
                    {item.status === 'BOOKING_LINK' && !item.dates_included ? ' · dates not passed to provider' : ''}
                  </small>
                  <small className="travel-link-note">{item.note}</small>
                </span>
                {item.status === 'UNAVAILABLE' ? (
                  <span className="travel-unavailable">
                    <a href={item.url} target="_blank" rel="noreferrer">
                      IRCTC booking
                    </a>
                    {item.information_url && (
                      <>
                        {' · '}
                        <a href={item.information_url} target="_blank" rel="noreferrer">
                          Rail enquiry
                        </a>
                      </>
                    )}
                  </span>
                ) : (
                  <a className="button button-outline" href={item.url} target="_blank" rel="noreferrer">
                    {item.status === 'DIRECTIONS' ? 'View directions' : `Search ${item.provider}`}
                  </a>
                )}
              </div>
            ))}
          </div>
          <small>{data.disclaimer}</small>
        </>
      )}
    </section>
  )
}
