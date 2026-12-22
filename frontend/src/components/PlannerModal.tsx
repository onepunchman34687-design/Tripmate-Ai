import { useState } from 'react'
import type { FormEvent } from 'react'
import { ArrowRight, ChevronDown, Route, Sparkles, X } from 'lucide-react'
import BudgetEstimateCard from './BudgetEstimateCard'
import DestinationSearch from './DestinationSearch'
import ItineraryView from './ItineraryView'
import TravelSearchLinks from './TravelSearchLinks'
import DestinationHotels from './DestinationHotels'
import DestinationTransport from './DestinationTransport'
import FlightOptions from './FlightOptions'
import TravelResearch from './TravelResearch'
import PlannerCheckpoint from './PlannerCheckpoint'
import TripMap from './TripMap'
import { CURRENCIES, TRAVEL_STYLES } from '../types/travel'
import type { BudgetEstimate, ItineraryProposal, TripDraft } from '../types/travel'
import { hasErrors, validateTripDraft } from '../lib/validation'
import type { TripErrors, TripField } from '../lib/validation'

type Props = {
  trip: TripDraft
  onTripChange: (trip: TripDraft) => void
  estimate: BudgetEstimate | null
  estimateDays: number | null
  estimateLoading: boolean
  estimateError: string
  onRetryEstimate: () => void
  plannerLoading: boolean
  plannerError: string
  onGenerate: () => void
  proposal: ItineraryProposal | null
  onProposalChange: (proposal: ItineraryProposal) => void
  onRegenerateDay: (dayNumber: number) => void
  regeneratingDay: number | null
  dayErrors: Record<number, string>
  onSave: () => void
  saving: boolean
  onClose: () => void
}

export default function PlannerModal({
  trip,
  onTripChange,
  estimate,
  estimateDays,
  estimateLoading,
  estimateError,
  onRetryEstimate,
  plannerLoading,
  plannerError,
  onGenerate,
  proposal,
  onProposalChange,
  onRegenerateDay,
  regeneratingDay,
  dayErrors,
  onSave,
  saving,
  onClose,
}: Props) {
  const [errors, setErrors] = useState<TripErrors>({})

  function patch(update: Partial<TripDraft>) {
    onTripChange({ ...trip, ...update })
    setErrors(current => {
      const next = { ...current }
      for (const key of Object.keys(update)) delete next[key as TripField]
      return next
    })
  }

  function check(): boolean {
    const next = validateTripDraft(trip)
    setErrors(next)
    return !hasErrors(next)
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!check()) return
    onGenerate()
  }

  function save() {
    if (!check()) return
    onSave()
  }

  const formInvalid = hasErrors(errors)

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onMouseDown={event => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <section className="planner-modal" role="dialog" aria-modal="true" aria-labelledby="planner-title">
        <button className="modal-close" onClick={onClose} aria-label="Close planner">
          <X size={20} />
        </button>
        <span className="eyebrow">
          <Sparkles size={14} /> YOUR NEXT ADVENTURE
        </span>
        <h2 id="planner-title">Let’s make a <em>plan.</em></h2>
        <p className="modal-intro">
          Enter a trip to see a rough estimate and AI-generated suggestions. Estimates are not live prices.
        </p>

        <form onSubmit={submit} noValidate>
          <div className="form-row">
            <DestinationSearch
              id="planner-origin"
              label="Starting from"
              value={trip.from}
              placeholder="e.g. Mumbai"
              selected={trip.originCoords}
              error={errors.from}
              onChange={value => patch({ from: value, originCoords: null })}
              onSelect={place =>
                patch({
                  from: place.name,
                  originCoords: { name: place.name, label: place.label, latitude: place.latitude, longitude: place.longitude },
                })
              }
              onClear={() => patch({ from: '', originCoords: null })}
            />
            <DestinationSearch
              id="planner-destination"
              label="Heading to"
              value={trip.destination}
              placeholder="e.g. Jaipur"
              selected={trip.destinationCoords}
              error={errors.destination}
              onChange={value => patch({ destination: value, destinationCoords: null })}
              onSelect={place =>
                patch({
                  destination: place.name,
                  destinationCoords: { name: place.name, label: place.label, latitude: place.latitude, longitude: place.longitude },
                })
              }
              onClear={() => patch({ destination: '', destinationCoords: null })}
            />
          </div>
          <p className="form-hint">
            Choose a search result to keep coordinates for the map, weather, and nearby places. You can also type a
            destination without coordinates.
          </p>

          <div className="form-row">
            <label>
              Leaving
              <input
                type="date"
                value={trip.start}
                aria-invalid={Boolean(errors.start)}
                onChange={event => patch({ start: event.target.value })}
              />
            </label>
            <label>
              Coming back
              <input type="date" value={trip.end} aria-invalid={Boolean(errors.end)} onChange={event => patch({ end: event.target.value })} />
            </label>
          </div>
          {errors.start && (
            <span className="field-error" role="alert">
              {errors.start}
            </span>
          )}
          {errors.end && (
            <span className="field-error" role="alert">
              {errors.end}
            </span>
          )}

          <div className="form-row">
            <label>
              Travellers
              <input
                type="number"
                min="1"
                max="30"
                value={trip.travellers}
                aria-invalid={Boolean(errors.travellers)}
                onChange={event => patch({ travellers: event.target.valueAsNumber })}
              />
            </label>
            <label>
              Your budget
              <input
                type="number"
                min="1"
                step="500"
                value={trip.budget}
                aria-invalid={Boolean(errors.budget)}
                onChange={event => patch({ budget: event.target.valueAsNumber })}
              />
            </label>
          </div>
          {errors.travellers && (
            <span className="field-error" role="alert">
              {errors.travellers}
            </span>
          )}
          {errors.budget && (
            <span className="field-error" role="alert">
              {errors.budget}
            </span>
          )}

          <div className="form-row">
            <label>
              Travel style
              <select value={trip.style} onChange={event => patch({ style: event.target.value as TripDraft['style'] })}>
                {TRAVEL_STYLES.map(style => (
                  <option key={style}>{style}</option>
                ))}
              </select>
              <ChevronDown className="select-chevron" size={15} />
            </label>
            <label>
              Currency
              <select value={trip.currency} onChange={event => patch({ currency: event.target.value as TripDraft['currency'] })}>
                {CURRENCIES.map(currency => (
                  <option key={currency}>{currency}</option>
                ))}
              </select>
              {errors.currency && (
                <span className="field-error" role="alert">
                  {errors.currency}
                </span>
              )}
            </label>
          </div>
          <div className="form-row form-row-single">
            <label>
              Things you love
              <input
                value={trip.interests}
                onChange={event => patch({ interests: event.target.value })}
                placeholder="Food, nature, culture"
              />
            </label>
          </div>

          <BudgetEstimateCard
            estimate={estimate}
            loading={estimateLoading}
            error={estimateError}
            onRetry={onRetryEstimate}
            currency={trip.currency}
            days={estimateDays}
            travellers={trip.travellers}
          />

          {formInvalid && (
            <p className="planner-alert" role="alert">
              Fix the highlighted fields before you continue.
            </p>
          )}

          {plannerError && (
            <div className="planner-alert" role="alert">
              <strong>We couldn’t generate your itinerary.</strong>
              <span>{plannerError}</span>
              <button type="button" className="text-link" onClick={onGenerate} disabled={plannerLoading}>
                Retry generation
              </button>
            </div>
          )}

          <div className="planner-submit-row">
            <button className="button button-outline" type="button" onClick={save} disabled={saving}>
              {saving ? 'Saving…' : 'Save trip'}
            </button>
            <button className="button button-dark modal-submit" type="submit" disabled={plannerLoading}>
              {plannerLoading ? 'Planning your trip…' : proposal ? 'Regenerate itinerary' : 'Generate itinerary'}{' '}
              {!plannerLoading && <ArrowRight size={16} />}
            </button>
          </div>
        </form>

        {proposal && (
          <ItineraryView
            proposal={proposal}
            onChange={onProposalChange}
            onRegenerateDay={onRegenerateDay}
            regeneratingDay={regeneratingDay}
            dayErrors={dayErrors}
            busy={plannerLoading}
          />
        )}

        {trip.originCoords && trip.destinationCoords ? (
          <TripMap
            key={`${trip.originCoords.latitude}:${trip.originCoords.longitude}|${trip.destinationCoords.latitude}:${trip.destinationCoords.longitude}`}
            origin={trip.originCoords}
            originLabel={trip.from || 'Starting point'}
            destination={trip.destinationCoords}
            destinationLabel={trip.destination || 'Destination'}
            days={estimateDays ?? (trip.start && trip.end ? Math.max(1, Math.round((Date.parse(trip.end) - Date.parse(trip.start)) / 86400000)) : 3)}
            travellers={trip.travellers}
            attractionLabels={proposal?.days.flatMap(day => day.activities.map(activity => activity.title)).filter(Boolean) ?? []}
            localTransitUrl={`https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(trip.from)}&destination=${encodeURIComponent(trip.destination)}&travelmode=transit`}
          />
        ) : (
          <section className="trip-map-section trip-map-prompt" aria-labelledby="trip-map-prompt-heading">
            <header>
              <span><Route size={16} /></span>
              <div>
                <p>ROUTE MAP</p>
                <h3 id="trip-map-prompt-heading">Select both locations to see the route</h3>
              </div>
            </header>
            <p>
              {trip.from.trim() && !trip.originCoords
                ? 'Select a starting point from the search results so TripMate can place it on the map.'
                : trip.destination.trim() && !trip.destinationCoords
                  ? 'Select a destination from the search results so TripMate can place it on the map.'
                  : 'Choose a starting point and a destination from the search results. The map and driving route will appear before you generate an itinerary.'}
            </p>
          </section>
        )}

        {trip.from.trim() && trip.destination.trim() && <FlightOptions trip={trip} />}
        {trip.from.trim() && trip.destination.trim() && <TravelResearch trip={trip} />}
        <PlannerCheckpoint trip={trip} onRestore={onTripChange} />

        {trip.destination.trim() && (
          <DestinationTransport
            destination={trip.destination}
            origin={trip.from}
            latitude={trip.destinationCoords?.latitude}
            longitude={trip.destinationCoords?.longitude}
          />
        )}

        {trip.destination.trim() && (
          <DestinationHotels
            destination={trip.destination}
            region={trip.destinationCoords?.label}
            startDate={trip.start}
            endDate={trip.end}
            travellers={trip.travellers}
            latitude={trip.destinationCoords?.latitude}
            longitude={trip.destinationCoords?.longitude}
          />
        )}

        <TravelSearchLinks trip={trip} />
      </section>
    </div>
  )
}
