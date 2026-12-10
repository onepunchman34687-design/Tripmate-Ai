import { BedDouble, ExternalLink, Ticket } from 'lucide-react'

type Props = {
  destination: string
  region?: string
  startDate?: string
  endDate?: string
  travellers?: number
}

/**
 * External search links only. No hotel inventory API is configured, so no
 * price, rating, or availability is shown or implied.
 */
export default function DestinationHotels({ destination, region, startDate, endDate, travellers = 2 }: Props) {
  const place = [destination, region].filter(Boolean).join(', ')
  const hotelParams = new URLSearchParams({
    ss: place,
    group_adults: String(Math.max(1, travellers)),
    no_rooms: '1',
    selected_currency: 'INR',
  })
  if (startDate) hotelParams.set('checkin', startDate)
  if (endDate) hotelParams.set('checkout', endDate)
  const hotelUrl = `https://www.booking.com/searchresults.html?${hotelParams.toString()}`
  const activityQuery = encodeURIComponent(`things to do in ${place}`)
  const activityUrl = `https://www.google.com/search?q=${activityQuery}`
  const mapsQuery = encodeURIComponent(`hotels in ${place}`)
  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${mapsQuery}`

  return (
    <section className="destination-hotels" aria-label="Hotels and activities for this destination">
      <div className="destination-hotels-head">
        <span className="eyebrow"><BedDouble size={13} /> HOTELS AND ACTIVITIES</span>
        <h3>Stay and do</h3>
        <p>
          These are external search links. TripMate has not checked live rates, rooms, or availability. Following a
          link opens another provider and does not complete a booking.
        </p>
      </div>
      <div className="destination-hotels-grid">
        <article className="hotel-search-card">
          <strong>Hotels in {destination}</strong>
          <p>
            Search external hotel results for {place}
            {startDate && endDate ? ` for ${startDate} to ${endDate}` : ''} · {travellers} traveller(s). Prices and
            availability are shown only on the provider site.
          </p>
          <div className="hotel-search-actions">
            <a className="button button-dark" href={hotelUrl} target="_blank" rel="noreferrer">
              Search hotels on Booking.com <ExternalLink size={13} />
            </a>
            <a className="button button-outline" href={mapsUrl} target="_blank" rel="noreferrer">
              View hotels area on Google Maps <ExternalLink size={13} />
            </a>
          </div>
          <small>External search · Booking.com / Google Maps · no rates are verified by TripMate</small>
        </article>
        <article className="hotel-search-card">
          <strong><Ticket size={14} /> Activities and attractions</strong>
          <p>
            The nearby places list above comes from OpenStreetMap. For tickets and tours, use an external search and
            check the provider page before you pay.
          </p>
          <div className="hotel-search-actions">
            <a className="button button-outline" href={activityUrl} target="_blank" rel="noreferrer">
              Search activities for {destination} <ExternalLink size={13} />
            </a>
          </div>
          <small>External search · TripMate has not checked prices, opening times, or ticket availability</small>
        </article>
      </div>
    </section>
  )
}
