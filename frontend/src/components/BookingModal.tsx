import { useState } from 'react'
import { CalendarDays, MapPin, X } from 'lucide-react'
import DestinationHotels from './DestinationHotels'
import TravelSearchLinks from './TravelSearchLinks'
import type { TripDraft } from '../types/travel'

type Props = {
  name: string
  region?: string
  trip: TripDraft
  onClose: () => void
}

export default function BookingModal({ name, region, trip, onClose }: Props) {
  const [origin, setOrigin] = useState(trip.from.trim() || 'India')
  const hasDates = Boolean(trip.start && trip.end)
  const start = hasDates ? trip.start : ''
  const end = hasDates ? trip.end : ''
  const dateText = hasDates ? `${trip.start} to ${trip.end}` : 'Dates not selected yet'
  const bookingTrip: TripDraft = { ...trip, from: origin, destination: name, start, end }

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
          <span><CalendarDays size={13} /> {dateText}</span>
          <span>{trip.travellers} traveller(s)</span>
        </div>
        <p className="destination-detail-note">
          TripMate does not sell travel or check prices. The links below open external provider search pages. Confirm all
          details on the provider site before you pay.
        </p>
        <div className="booking-origin-field">
          <label htmlFor="booking-origin">Travelling from</label>
          <input
            id="booking-origin"
            value={origin}
            placeholder="e.g. Hyderabad"
            onChange={event => setOrigin(event.target.value)}
          />
        </div>
        <TravelSearchLinks trip={bookingTrip} />
        <DestinationHotels
          destination={name}
          region={region}
          startDate={start}
          endDate={end}
          travellers={trip.travellers}
        />
      </section>
    </div>
  )
}
