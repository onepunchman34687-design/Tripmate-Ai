import { useEffect, useState } from 'react'
import { CalendarDays, MapPin, X } from 'lucide-react'
import { apiJson } from '../lib/api'
import type { Place } from '../types/travel'
import DestinationHotels from './DestinationHotels'
import DestinationPhotos from './DestinationPhotos'
import TripMap from './TripMap'

export default function DestinationDetailModal({
  name,
  place: selectedPlace,
  startDate = '',
  endDate = '',
  travellers = 2,
  onClose,
  onPlan,
}: {
  name: string
  place?: Place | null
  startDate?: string
  endDate?: string
  travellers?: number
  onClose: () => void
  onPlan: () => void
}) {
  const [place, setPlace] = useState<Place | null>(selectedPlace ?? null)
  const [loading, setLoading] = useState(!selectedPlace)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (selectedPlace) {
      Promise.resolve().then(() => {
        setPlace(selectedPlace)
        setLoading(false)
        setError('')
      })
      return
    }
    let active = true
    Promise.resolve().then(() => {
      if (!active) return
      setLoading(true)
      setError('')
    })
    apiJson<{ results: Place[] }>(`/api/destinations/search?q=${encodeURIComponent(name)}`, {}, 10000)
      .then(data => {
        if (!active) return
        if (data.results?.[0]) setPlace(data.results[0])
        else setError('No mapped coordinates were found for this destination.')
      })
      .catch(reason => {
        if (active) setError(reason instanceof Error ? reason.message : 'Could not load this destination.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [attempt, name, selectedPlace])

  const region = place?.label || name
  const dateText = startDate && endDate ? `${startDate} to ${endDate}` : 'Dates not selected yet'

  return (
    <div
      className="modal-backdrop detail-backdrop"
      role="presentation"
      onMouseDown={event => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <section className="destination-detail" role="dialog" aria-modal="true" aria-labelledby="destination-detail-title">
        <button className="modal-close" onClick={onClose} aria-label="Close destination details">
          <X size={20} />
        </button>
        <span className="eyebrow">
          <MapPin size={13} /> DESTINATION GUIDE
        </span>
        <h2 id="destination-detail-title">
          Explore <em>{name}</em>
        </h2>
        <div className="destination-meta" aria-label="Destination details">
          <span><MapPin size={13} /> {region}</span>
          <span><CalendarDays size={13} /> {dateText}</span>
          <span>{travellers} traveller(s)</span>
        </div>
        <p className="destination-detail-note">
          This page uses map and place data from OpenStreetMap. Some details may be missing or out of date. AI text and links are not verified travel facts.
        </p>

        <DestinationPhotos name={name} region={region} />

        {loading && <p className="map-status">Finding destination coordinates…</p>}
        {error && (
          <div className="map-error" role="alert">
            <span>{error}</span>
            <button type="button" className="text-link" onClick={() => setAttempt(value => value + 1)}>
              Retry
            </button>
          </div>
        )}
        {place && (
          <>
            <p className="destination-place-label">
              Map centre: {place.label || place.name} · {place.latitude.toFixed(3)}, {place.longitude.toFixed(3)}
            </p>
            <TripMap
              key={`${place.latitude}:${place.longitude}`}
              origin={null}
              destination={place}
              startDate={startDate}
              endDate={endDate}
            />
            <DestinationHotels destination={name} region={place.label || name} startDate={startDate} endDate={endDate} travellers={travellers} latitude={place.latitude} longitude={place.longitude} />
            <p className="map-attribution-note">
              Map and place data © OpenStreetMap contributors. Weather by Open-Meteo. Photos by Wikimedia Commons contributors when available. Nearby places, weather, and photos can be unavailable without affecting trip saving.
            </p>
            <button className="button button-dark detail-plan" onClick={onPlan}>
              Plan a trip to {name}
            </button>
          </>
        )}
        {!place && !loading && !error && (
          <DestinationHotels destination={name} region={region} startDate={startDate} endDate={endDate} travellers={travellers} />
        )}
      </section>
    </div>
  )
}
