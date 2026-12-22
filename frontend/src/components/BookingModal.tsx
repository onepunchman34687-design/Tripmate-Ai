import { useEffect, useState } from 'react'
import { ArrowRight, CalendarDays, MapPin, X } from 'lucide-react'
import DestinationHotels from './DestinationHotels'
import DestinationTransport from './DestinationTransport'
import TravelSearchLinks from './TravelSearchLinks'
import { apiJson, messageForApiError } from '../lib/api'
import { formatMoney } from '../lib/format'
import { tripDays } from '../lib/validation'
import type { BudgetEstimate, TripDraft } from '../types/travel'

type Props = {
  name: string
  region?: string
  trip: TripDraft
  onGenerateItinerary: (draft: TripDraft) => void
  onClose: () => void
}

export default function BookingModal({ name, region, trip, onGenerateItinerary, onClose }: Props) {
  const [origin, setOrigin] = useState(trip.from.trim())
  const [start, setStart] = useState(trip.start)
  const [end, setEnd] = useState(trip.end)
  const [travellers, setTravellers] = useState(trip.travellers)
  const [estimate, setEstimate] = useState<BudgetEstimate | null>(null)
  const [estimateLoading, setEstimateLoading] = useState(false)
  const [estimateError, setEstimateError] = useState('')
  const [estimateAttempt, setEstimateAttempt] = useState(0)

  const days = tripDays(start, end)
  const validDates = days !== null
  const hasAnyDate = Boolean(start || end)
  const dateError = hasAnyDate && !validDates
    ? 'Choose both dates, with check-out after check-in and within 30 nights.'
    : ''
  const travellersValid = Number.isInteger(travellers) && travellers >= 1 && travellers <= 30
  const dateText = validDates ? `${start} to ${end}` : 'Dates not selected yet'
  const nightsText = validDates ? `${days} night${days === 1 ? '' : 's'}` : ''
  const routeText = `${origin.trim() || 'Starting point not set'} → ${name}`

  useEffect(() => {
    if (!validDates || !travellersValid || !days) return
    const controller = new AbortController()
    const timer = window.setTimeout(() => {
      setEstimateLoading(true)
      setEstimateError('')
      apiJson<BudgetEstimate>(
        '/api/budget/estimate',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            days,
            travellers,
            budget: trip.budget,
            style: trip.style,
            currency: trip.currency,
          }),
        },
        12000,
      )
        .then(result => {
          if (!controller.signal.aborted) setEstimate(result)
        })
        .catch(reason => {
          if (controller.signal.aborted) return
          setEstimate(null)
          setEstimateError(messageForApiError(reason, 'Could not calculate a rough estimate. Please retry.'))
        })
        .finally(() => {
          if (!controller.signal.aborted) setEstimateLoading(false)
        })
    }, 300)
    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [validDates, days, travellers, travellersValid, trip.budget, trip.style, trip.currency, estimateAttempt])

  const bookingTrip: TripDraft = {
    ...trip,
    from: origin.trim(),
    destination: name,
    start: validDates ? start : '',
    end: validDates ? end : '',
    travellers: travellersValid ? travellers : trip.travellers,
  }
  const stayCategory = estimate?.categories.find(item => item.category === 'accommodation')
  const canGenerate = origin.trim().length >= 2 && travellersValid && !dateError

  return (
    <div
      className="modal-backdrop detail-backdrop"
      role="presentation"
      onMouseDown={event => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <section className="destination-detail booking-modal" role="dialog" aria-modal="true" aria-labelledby="booking-title">
        <button className="modal-close" onClick={onClose} aria-label="Close booking options">
          <X size={20} />
        </button>
        <span className="eyebrow">
          <MapPin size={13} /> BOOK THE TRIP
        </span>
        <h2 id="booking-title">
          Book <em>{name}</em>
        </h2>
        <div className="destination-meta" aria-label="Booking trip details">
          <span><MapPin size={13} /> {region || name}</span>
          <span><CalendarDays size={13} /> {dateText}{nightsText ? ` · ${nightsText}` : ''}</span>
          <span>{travellersValid ? travellers : trip.travellers} traveller(s) · 1 room</span>
        </div>
        <p className="destination-detail-note">
          TripMate does not sell travel or check prices. The links below open external provider search pages. Confirm all
          details on the provider site before you pay.
        </p>

        <section className="booking-details" aria-label="Booking details">
          <span className="eyebrow"><CalendarDays size={13} /> YOUR TRIP DETAILS</span>
          <h3>Booking details</h3>
          <div className="booking-fields">
            <label htmlFor="booking-origin">
              Travelling from
              <input
                id="booking-origin"
                value={origin}
                placeholder="e.g. Hyderabad"
                onChange={event => setOrigin(event.target.value)}
              />
            </label>
            <label htmlFor="booking-start">
              Check-in
              <input
                id="booking-start"
                type="date"
                value={start}
                onChange={event => setStart(event.target.value)}
              />
            </label>
            <label htmlFor="booking-end">
              Check-out
              <input
                id="booking-end"
                type="date"
                value={end}
                onChange={event => setEnd(event.target.value)}
              />
            </label>
            <label htmlFor="booking-travellers">
              Travellers
              <input
                id="booking-travellers"
                type="number"
                min={1}
                max={30}
                value={travellers}
                onChange={event => setTravellers(Number(event.target.value))}
              />
            </label>
          </div>
          {dateError && <p className="planner-alert" role="alert">{dateError}</p>}
          {!travellersValid && (
            <p className="planner-alert" role="alert">Enter a whole number of travellers from 1 to 30.</p>
          )}
          <dl className="booking-summary">
            <div>
              <dt>Route</dt>
              <dd>{routeText}</dd>
            </div>
            <div>
              <dt>Dates</dt>
              <dd>{validDates ? `${start} to ${end} · ${nightsText}` : 'Select check-in and check-out dates'}</dd>
            </div>
            <div>
              <dt>Stay</dt>
              <dd>{travellersValid ? `${travellers} traveller(s) · 1 room` : '—'}</dd>
            </div>
          </dl>
          <div className="booking-estimate" aria-label="Rough booking estimate">
            {!validDates ? (
              <p>Select check-in and check-out dates to see a rough planning estimate for this trip.</p>
            ) : !travellersValid ? (
              <p>Enter valid travellers to see a rough planning estimate.</p>
            ) : estimateLoading && !estimate ? (
              <p role="status">Calculating rough estimate…</p>
            ) : estimateError ? (
              <div role="alert" className="search-error">
                <span>{estimateError}</span>
                <button type="button" className="text-link" onClick={() => setEstimateAttempt(value => value + 1)}>
                  Retry estimate
                </button>
              </div>
            ) : estimate ? (
              <>
                <strong>Rough estimate {formatMoney(estimate.total, estimate.currency)} for {days} day(s)</strong>
                <span>
                  {formatMoney(estimate.per_person, estimate.currency)} per person ·{' '}
                  {formatMoney(estimate.daily_average, estimate.currency)} per day
                  {stayCategory ? ` · Stay about ${formatMoney(stayCategory.amount, estimate.currency)}` : ''}
                </span>
                <small>
                  Rough planning estimate only, not a live quote. TripMate has not checked prices or availability.
                </small>
              </>
            ) : null}
          </div>
          <button
            type="button"
            className="button button-dark booking-generate"
            disabled={!canGenerate}
            onClick={() => onGenerateItinerary(bookingTrip)}
          >
            Generate itinerary <ArrowRight size={15} />
          </button>
          {!canGenerate && (
            <small className="destination-detail-note">
              Enter your starting city, choose valid travellers, and check the dates to generate an itinerary.
            </small>
          )}
        </section>

        {origin.trim() ? (
          <TravelSearchLinks trip={bookingTrip} />
        ) : (
          <p className="destination-detail-note">Enter your starting city to load travel search links for this route.</p>
        )}
        <DestinationTransport destination={name} origin={origin.trim()} />
        <DestinationHotels
          destination={name}
          region={region}
          startDate={validDates ? start : ''}
          endDate={validDates ? end : ''}
          travellers={travellersValid ? travellers : trip.travellers}
        />
      </section>
    </div>
  )
}
