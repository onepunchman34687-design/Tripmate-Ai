import type { TripDraft } from '../types/travel'

export type TravelSearchProvider = {
  hotelSearchUrl: (trip: TripDraft) => string
  flightSearchUrl: (trip: TripDraft) => string
}

export const externalSearchProvider: TravelSearchProvider = {
  hotelSearchUrl: trip => {
    const params = new URLSearchParams({ ss: trip.destination, group_adults: String(trip.travellers), no_rooms: '1' })
    if (trip.start) params.set('checkin', trip.start)
    if (trip.end) params.set('checkout', trip.end)
    return `https://www.booking.com/searchresults.html?${params.toString()}`
  },
  flightSearchUrl: trip => {
    const dates = trip.start ? ` on ${trip.start}${trip.end ? ` returning ${trip.end}` : ''}` : ''
    const query = `Flights from ${trip.from} to ${trip.destination}${dates} for ${trip.travellers} ${trip.travellers === 1 ? 'traveller' : 'travellers'}`
    return `https://www.google.com/travel/flights?q=${encodeURIComponent(query)}`
  },
}
