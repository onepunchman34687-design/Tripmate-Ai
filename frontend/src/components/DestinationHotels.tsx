import { BedDouble, ExternalLink, MapPin, Ticket } from 'lucide-react'
import { useEffect, useState } from 'react'
import { apiJson } from '../lib/api'

type NearbyPlace = {
  id: string
  name: string
  category: string
  kind: string
  latitude: number
  longitude: number
  description: string
  address: string | null
  website: string | null
  osm_url: string | null
}

type Props = {
  destination: string
  region?: string
  startDate?: string
  endDate?: string
  travellers?: number
  latitude?: number
  longitude?: number
}

function distanceKm(aLat: number, aLon: number, bLat: number, bLon: number): number {
  const R = 6371
  const dLat = ((bLat - aLat) * Math.PI) / 180
  const dLon = ((bLon - aLon) * Math.PI) / 180
  const lat1 = (aLat * Math.PI) / 180
  const lat2 = (bLat * Math.PI) / 180
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(h))
}

export default function DestinationHotels({ destination, region, startDate, endDate, travellers = 2, latitude, longitude }: Props) {
  const place = [destination, region].filter(Boolean).join(', ')
  const [coords, setCoords] = useState<{ lat: number; lon: number } | null>(
    latitude != null && longitude != null ? { lat: latitude, lon: longitude } : null,
  )
  const [loadingCoords, setLoadingCoords] = useState(latitude == null || longitude == null)
  const [coordError, setCoordError] = useState('')
  const [hotels, setHotels] = useState<(NearbyPlace & { distanceKm: number })[]>([])
  const [loadingHotels, setLoadingHotels] = useState(false)
  const [hotelError, setHotelError] = useState('')
  const [sortBy, setSortBy] = useState<'distance' | 'name'>('distance')

    useEffect(() => {
    if (coords) return
    let active = true
    Promise.resolve().then(() => {
      setLoadingCoords(true)
      setCoordError('')
    })
    apiJson<{ results: { latitude: number; longitude: number }[] }>(
      `/api/destinations/search?q=${encodeURIComponent(destination)}`,
      {},
      10000,
    )
      .then(data => {
        if (!active) return
        const first = data.results?.[0]
        if (first) setCoords({ lat: first.latitude, lon: first.longitude })
        else setCoordError('No map coordinates were found for this destination.')
      })
      .catch(reason => {
        if (!active) return
        if (reason instanceof Error && 'kind' in reason && (reason as { kind?: string }).kind === 'timeout') return
        setCoordError(reason instanceof Error ? reason.message : 'Could not find this destination on the map.')
      })
      .finally(() => {
        if (active) setLoadingCoords(false)
      })
    return () => {
      active = false
    }
  }, [coords, destination])

  useEffect(() => {
    if (!coords) return
    let active = true
    Promise.resolve().then(() => {
      setLoadingHotels(true)
      setHotelError('')
    })
    apiJson<{ results: NearbyPlace[] }>(
      `/api/places/nearby?latitude=${coords.lat}&longitude=${coords.lon}&radius_meters=8000`,
      {},
      15000,
    )
      .then(data => {
        if (!active) return
        const list = (data.results || []).filter(item => item.kind === 'hotel')
        const sorted = list
          .map(item => ({ ...item, distanceKm: distanceKm(coords.lat, coords.lon, item.latitude, item.longitude) }))
          .sort((a, b) => a.distanceKm - b.distanceKm)
        setHotels(sorted)
      })
      .catch(reason => {
        if (!active) return
        if (reason instanceof Error && 'kind' in reason && (reason as { kind?: string }).kind === 'timeout') return
        setHotelError(reason instanceof Error ? reason.message : 'Nearby hotels are temporarily unavailable.')
      })
      .finally(() => {
        if (active) setLoadingHotels(false)
      })
    return () => {
      active = false
    }
  }, [coords])

  const sortedHotels = [...hotels].sort((a, b) => {
    if (sortBy === 'name') return a.name.localeCompare(b.name)
    return a.distanceKm - b.distanceKm
  })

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
          These are external search links and mapped places. TripMate has not checked live rates, rooms, or availability.
          Following a link opens another provider and does not complete a booking.
        </p>
      </div>

      <div className="hotel-results" aria-label="Nearby hotels">
        <div className="hotel-results-head">
          <strong>Nearby hotels from OpenStreetMap</strong>
          <small>Sorted by nearby distance only. Real price sorting needs a live hotel price provider. TripMate does not show fake prices.</small>
        </div>
        {loadingCoords && <p className="map-status">Finding destination coordinates…</p>}
        {coordError && <p className="map-error" role="alert">{coordError}</p>}
        {!loadingCoords && !coordError && (loadingHotels ? (
          <p className="map-status">Loading nearby hotels…</p>
        ) : hotelError ? (
          <p className="map-error" role="alert">{hotelError}</p>
        ) : sortedHotels.length ? (
          <>
          <div className="hotel-sort-row">
            <label htmlFor="hotel-sort">Sort by</label>
            <select id="hotel-sort" value={sortBy} onChange={event => setSortBy(event.target.value as 'distance' | 'name')}>
              <option value="distance">Nearby locality (distance)</option>
              <option value="name">Name</option>
              <option value="price" disabled>Price (not checked by TripMate)</option>
            </select>
          </div>
          <ul className="hotel-result-list">
            {sortedHotels.map(hotel => {
              const bookingQuery = encodeURIComponent(`${hotel.name} ${place}`)
              const bookingHotelUrl = `https://www.booking.com/searchresults.html?ss=${bookingQuery}&checkin=${startDate || ''}&checkout=${endDate || ''}&group_adults=${Math.max(1, travellers)}&no_rooms=1&selected_currency=INR`
              const distance = (hotel as NearbyPlace & { distanceKm?: number }).distanceKm
              return (
                <li key={hotel.id} className="hotel-result-card">
                  <div className="hotel-result-main">
                    <strong>{hotel.name}</strong>
                    <span className="hotel-result-kind">{hotel.category.replace(/_/g, ' ')}</span>
                    <p className="hotel-result-location">
                      <MapPin size={13} /> {hotel.address || `${hotel.latitude.toFixed(4)}, ${hotel.longitude.toFixed(4)}`}
                    </p>
                    {distance != null && (
                      <small className="hotel-result-distance">About {distance.toFixed(1)} km from the destination centre</small>
                    )}
                    <p className="hotel-result-description">{hotel.description}</p>
                    <small className="hotel-result-source">Source: OpenStreetMap · © OpenStreetMap contributors · no rates verified</small>
                  </div>
                  <div className="hotel-result-actions">
                    <a className="button button-dark" href={bookingHotelUrl} target="_blank" rel="noreferrer">
                      Check rates on Booking.com <ExternalLink size={13} />
                    </a>
                    {hotel.osm_url && (
                      <a className="button button-outline" href={hotel.osm_url} target="_blank" rel="noreferrer">
                        View on OpenStreetMap <ExternalLink size={13} />
                      </a>
                    )}
                    {hotel.website && (
                      <a className="button button-outline" href={hotel.website} target="_blank" rel="noreferrer">
                        Provider website <ExternalLink size={13} />
                      </a>
                    )}
                  </div>
                </li>
              )
            })}
          </ul>
          </>
        ) : (
          <p className="map-status">No mapped hotels were found nearby. Use the area search below.</p>
        ))}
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
