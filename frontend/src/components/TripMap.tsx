import { ArrowRightLeft, CalendarDays, CloudSun, Compass, ExternalLink, MapPin, Navigation } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { CircleMarker, MapContainer, Marker, Polyline, Popup, TileLayer, useMap } from 'react-leaflet'
import type { LatLngExpression } from 'leaflet'
import L from 'leaflet'
import { apiJson } from '../lib/api'

type Coordinates = { lat: number; lon: number }
type PlaceKind = 'hotel' | 'restaurant' | 'attraction'
type MapPlace = { id?: string; name: string; lat: number; lon: number; kind: PlaceKind; category?: string; description?: string; address?: string | null; website?: string | null; imageUrl?: string | null; osmUrl?: string | null }

function placeId(place: MapPlace): string {
  return place.id ?? `${place.name}-${place.lat}-${place.lon}`
}
type WeatherDay = { date: string; temp_max_c: number; temp_min_c: number; condition: string; precipitation_chance: number; wind_kph: number }
type PlaceLike = Coordinates | { latitude: number; longitude: number; name?: string; label?: string | null }

const startIcon = L.divIcon({ className: 'trip-map-marker start', html: '<span>A</span>', iconSize: [30, 30], iconAnchor: [15, 15] })
const endIcon = L.divIcon({ className: 'trip-map-marker end', html: '<span>B</span>', iconSize: [30, 30], iconAnchor: [15, 15] })
const attractionIcon = L.divIcon({ className: 'trip-map-marker attraction', html: '<span>•</span>', iconSize: [22, 22], iconAnchor: [11, 11] })

const selectedPlaceIcon = L.divIcon({ className: 'trip-map-marker selected', html: '<span>●</span>', iconSize: [30, 30], iconAnchor: [15, 15] })

function FocusSelected({ place }: { place: MapPlace | null }) {
  const map = useMap()
  const key = place ? `${place.name}|${place.lat},${place.lon}` : ''
  const last = useRef('')
  useEffect(() => {
    if (!place || last.current === key) return
    last.current = key
    map.setView([place.lat, place.lon], Math.max(map.getZoom(), 12), { animate: true })
  }, [key, map, place])
  return null
}

function PlacePhoto({ place, fallbackLabel }: { place: MapPlace; fallbackLabel: string }) {
  const [failedFor, setFailedFor] = useState<string | null>(null)
  const photoKey = `${place.name}|${place.imageUrl ?? ''}`
  const failed = failedFor === photoKey
  if (place.imageUrl && !failed) {
    return (
      <figure className="place-photo">
        <img src={place.imageUrl} alt={`Photo from OpenStreetMap for ${place.name}`} loading="lazy" onError={() => setFailedFor(photoKey)} />
        <figcaption>Photo from OpenStreetMap tags for this place. Check the source page for licence details.</figcaption>
      </figure>
    )
  }
  return (
    <div className="place-photo-fallback" role="img" aria-label={fallbackLabel}>
      <span>{place.name?.slice(0, 1) || '•'}</span>
      <p>No venue photo is available for this place. TripMate does not use an unrelated image as if it showed this venue.</p>
    </div>
  )
}

type Props = {
  origin: PlaceLike | null
  originLabel?: string
  destination: PlaceLike | null
  destinationLabel?: string
  days?: number
  travellers?: number
  attractionLabels?: string[]
  localTransitUrl?: string | null
  startDate?: string
  endDate?: string
  onAddAttraction?: (activity: { title: string; location: string }) => void
}

function FitPlaces({ points }: { points: LatLngExpression[] }) {
  const map = useMap()
  const last = useRef('')
  const key = points.map(p => Array.isArray(p) ? p.join(',') : `${p.lat},${p.lng}`).join('|')
  useEffect(() => {
    if (points.length < 1 || last.current === key) return
    last.current = key
    if (points.length === 1) {
      const p = points[0]
      const lat = Array.isArray(p) ? p[0] : p.lat
      const lng = Array.isArray(p) ? p[1] : p.lng
      map.setView([lat, lng], Math.max(map.getZoom(), 9), { animate: true })
      return
    }
    const bounds = L.latLngBounds(points.map(p => Array.isArray(p) ? L.latLng(p[0], p[1]) : L.latLng(p.lat, p.lng)))
    map.fitBounds(bounds.pad(0.12), { animate: true })
  }, [key, map, points])
  return null
}

function extractLat(value: PlaceLike | null): number | null {
  if (!value) return null
  if ('lat' in value) return value.lat
  if ('latitude' in value) return value.latitude
  return null
}

function extractLon(value: PlaceLike | null): number | null {
  if (!value) return null
  if ('lon' in value) return value.lon
  if ('longitude' in value) return value.longitude
  return null
}

export default function TripMap(props: Props) {
  const originInput = props.origin
  const destinationInput = props.destination
  const originRawLat = extractLat(originInput)
  const originRawLon = extractLon(originInput)
  const destinationRawLat = extractLat(destinationInput)
  const destinationRawLon = extractLon(destinationInput)
  const origin = useMemo<Coordinates | null>(() => originRawLat != null && originRawLon != null ? { lat: originRawLat, lon: originRawLon } : null, [originRawLat, originRawLon])
  const destination = useMemo<Coordinates | null>(() => destinationRawLat != null && destinationRawLon != null ? { lat: destinationRawLat, lon: destinationRawLon } : null, [destinationRawLat, destinationRawLon])
  const originLabel = props.originLabel ?? (originInput && 'name' in originInput ? originInput.name ?? '' : '')
  const destinationLabel = props.destinationLabel ?? (destinationInput && 'name' in destinationInput ? destinationInput.name ?? '' : '')
  const days = props.days ?? 3
  const travellers = props.travellers ?? 1
  const attractionLabels = props.attractionLabels ?? []
  const localTransitUrl = props.localTransitUrl ?? null
  const [route, setRoute] = useState<LatLngExpression[]>([])
  const [routeSummary, setRouteSummary] = useState('')
  const [routeNote, setRouteNote] = useState('')
  const [routeError, setRouteError] = useState('')
  const [routeLoading, setRouteLoading] = useState(false)
  const [places, setPlaces] = useState<MapPlace[]>([])
  const [placesError, setPlacesError] = useState('')
  const [weather, setWeather] = useState<WeatherDay[]>([])
  const [weatherError, setWeatherError] = useState('')
  const startDate = props.startDate ?? ''
  const endDate = props.endDate ?? ''
  const hasTripDates = /^\d{4}-\d{2}-\d{2}$/.test(startDate) && /^\d{4}-\d{2}-\d{2}$/.test(endDate) && startDate <= endDate
  const [manual, setManual] = useState('')
  const [manualBusy, setManualBusy] = useState(false)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [placesLoading, setPlacesLoading] = useState(false)
  const [kindFilter, setKindFilter] = useState<'all' | PlaceKind>('all')

  const destinationPosition = useMemo<LatLngExpression | null>(() => destination ? [destination.lat, destination.lon] : null, [destination])
  const originPosition = useMemo<LatLngExpression | null>(() => origin ? [origin.lat, origin.lon] : null, [origin])

  const routeKey = origin && destination ? `${origin.lat},${origin.lon}|${destination.lat},${destination.lon}` : ''
  const [trackedRouteKey, setTrackedRouteKey] = useState(routeKey)
  if (routeKey !== trackedRouteKey) {
    setTrackedRouteKey(routeKey)
    setRoute([])
    setRouteSummary('')
    setRouteNote('')
    setRouteError('')
    setRouteLoading(Boolean(origin && destination))
  }

  useEffect(() => {
    if (!origin || !destination) return
    const controller = new AbortController()

    apiJson<{ distance_meters?: number; duration_seconds?: number; geometry?: { coordinates?: [number, number][] } }>(
      '/api/routes/drive',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({ coordinates: [[origin.lat, origin.lon], [destination.lat, destination.lon]] }),
      },
      15000,
    )
      .then(data => {
        if (controller.signal.aborted) return
        const points = (data.geometry?.coordinates ?? []).map(([lng, lat]) => [lat, lng] as LatLngExpression)
        if (points.length >= 2) {
          setRoute(points)
          const distance = typeof data.distance_meters === 'number' ? `${(data.distance_meters / 1000).toFixed(1)} km` : ''
          const minutes = typeof data.duration_seconds === 'number' ? Math.round(data.duration_seconds / 60) : null
          const duration = minutes == null ? '' : minutes >= 60 ? `${Math.floor(minutes / 60)} hr ${minutes % 60} min driving` : `${minutes} min driving`
          setRouteSummary([distance, duration].filter(Boolean).join(' · '))
          setRouteNote(`Route for ${originLabel} → ${destinationLabel} · OpenStreetMap routing (OSRM).`)
        } else {
          setRouteError('The route service did not return a road route for these places. The map stays usable. Try selecting different places.')
          setRouteNote(`Could not draw a road route for ${originLabel} → ${destinationLabel}.`)
        }
      })
      .catch(() => {
        if (controller.signal.aborted) return
        setRoute([])
        setRouteError('Could not load the driving route. The map stays visible. Try selecting the places again.')
      })
      .finally(() => {
        if (!controller.signal.aborted) setRouteLoading(false)
      })
    return () => controller.abort()
  }, [destination, origin, originLabel, destinationLabel])

  const destinationKey = destination ? `${destination.lat},${destination.lon}` : ''
  const [trackedDestinationKey, setTrackedDestinationKey] = useState(destinationKey)
  if (destinationKey !== trackedDestinationKey) {
    setTrackedDestinationKey(destinationKey)
    setPlaces([])
    setPlacesError('')
    setSelectedId(null)
    setKindFilter('all')
    setPlacesLoading(Boolean(destination))
    setWeather([])
    setWeatherError('')
  }

  useEffect(() => {
    if (!destination) return
    const controller = new AbortController()

    apiJson<{ results?: Array<{ id?: string; name: string; latitude: number; longitude: number; category?: string; kind?: string; description?: string; address?: string | null; website?: string | null; image_url?: string | null; osm_url?: string | null }> }>(
      `/api/places/nearby?latitude=${destination.lat}&longitude=${destination.lon}`,
      { signal: controller.signal },
      12000,
    )
      .then(data => {
        if (controller.signal.aborted) return
        const mapped: MapPlace[] = (data.results ?? []).map(item => ({
          id: item.id || `${item.name}-${item.latitude}-${item.longitude}`,
          name: item.name,
          lat: item.latitude,
          lon: item.longitude,
          kind: item.kind === 'hotel' || item.kind === 'restaurant' ? item.kind : 'attraction',
          category: item.category,
          description: item.description,
          address: item.address ?? null,
          website: item.website ?? null,
          imageUrl: item.image_url ?? null,
          osmUrl: item.osm_url ?? null,
        }))
        setPlaces(mapped)
        if (mapped[0]) setSelectedId(mapped[0].id ?? null)
      })
      .catch(() => { if (!controller.signal.aborted) setPlacesError('Could not load nearby attractions. The route map is still available.') })
      .finally(() => { if (!controller.signal.aborted) setPlacesLoading(false) })
    return () => controller.abort()
  }, [destination])

  useEffect(() => {
    if (!destination) return
    const controller = new AbortController()

    apiJson<{ daily?: { time?: string[]; temperature_2m_max?: number[]; temperature_2m_min?: number[]; weather_code?: number[]; precipitation_probability_max?: Array<number | null>; wind_speed_10m_max?: number[] } }>(
      `/api/weather/forecast?latitude=${destination.lat}&longitude=${destination.lon}${hasTripDates ? `&start_date=${startDate}&end_date=${endDate}` : ''}`,
      { signal: controller.signal },
      12000,
    )
      .then(data => {
        if (controller.signal.aborted) return
        const daily = data.daily
        if (!daily?.time) return
        setWeather(daily.time.map((date, index) => ({
          date,
          temp_max_c: daily.temperature_2m_max?.[index] ?? 0,
          temp_min_c: daily.temperature_2m_min?.[index] ?? 0,
          condition: 'Forecast available',
          precipitation_chance: daily.precipitation_probability_max?.[index] ?? 0,
          wind_kph: daily.wind_speed_10m_max?.[index] ?? 0,
        })))
      })
      .catch(() => { if (!controller.signal.aborted) setWeatherError('Could not load weather for the destination. The route map is still available.') })
    return () => controller.abort()
  }, [days, destination, hasTripDates, startDate, endDate])

  const fitPoints = useMemo<LatLngExpression[]>(() => {
    const base: LatLngExpression[] = []
    if (originPosition) base.push(originPosition)
    if (destinationPosition) base.push(destinationPosition)
    return [...route, ...base]
  }, [destinationPosition, originPosition, route])

  async function addManual(event: FormEvent) {
    event.preventDefault()
    const label = manual.trim()
    if (!label || !destination) return
    setManualBusy(true)
    try {
      const data = await apiJson<{ results?: Array<{ name: string; latitude: number; longitude: number }> }>(
        `/api/destinations/search?q=${encodeURIComponent(label)}`,
        {},
        12000,
      )
      const first = data.results?.[0]
      if (first) { const added: MapPlace = { id: 'manual-' + first.name, name: first.name, lat: first.latitude, lon: first.longitude, kind: 'attraction' }; setPlaces(current => [added, ...current.filter(item => item.name !== first.name)]); setKindFilter('all'); setSelectedId(placeId(added)) }
    } catch {
      setPlacesError('Could not add that place to the map. Try a clearer name or select it from suggestions.')
    } finally {
      setManualBusy(false)
      setManual('')
    }
  }

  const kindLabel = (kind: PlaceKind | undefined) => ({ hotel: 'Hotel', restaurant: 'Restaurant / cafe', attraction: 'Attraction' })[kind ?? 'attraction']
  const visiblePlaces = kindFilter === 'all' ? places : places.filter(place => place.kind === kindFilter)
  // The detail card only ever shows a place the filter still shows.
  const selectedPlace = visiblePlaces.find(place => placeId(place) === selectedId) ?? visiblePlaces[0] ?? null
  const selectPlace = (place: MapPlace) => setSelectedId(placeId(place))
  const changeFilter = (value: 'all' | PlaceKind) => {
    setKindFilter(value)
    const next = value === 'all' ? places : places.filter(place => place.kind === value)
    setSelectedId(next[0] ? placeId(next[0]) : null)
  }

  return (
    <section className="trip-map-section" aria-labelledby="trip-map-heading">
      <header>
        <span><Compass size={16} /></span>
        <div>
          <p>ROUTE MAP</p>
          <h3 id="trip-map-heading">{originLabel && destinationLabel ? `${originLabel} → ${destinationLabel}` : 'Route map'}</h3>
        </div>
      </header>

      {routeError && <p className="route-map-error" role="alert">{routeError}</p>}

      <MapContainer center={destinationPosition ?? [20.5937, 78.9629]} zoom={destinationPosition ? 9 : 5} scrollWheelZoom={false} className="trip-leaflet-map" attributionControl>
        <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' />
        {origin && originPosition && (
          <Marker position={originPosition} icon={startIcon}>
            <Popup><b>{originLabel || 'Starting point'}</b><br />Starting point</Popup>
          </Marker>
        )}
        {destination && destinationPosition && (
          <Marker position={destinationPosition} icon={endIcon}>
            <Popup><b>{destinationLabel || 'Destination'}</b><br />Destination</Popup>
          </Marker>
        )}
        {origin && <CircleMarker center={[origin.lat, origin.lon]} radius={7} pathOptions={{ color: '#174d3f', fillColor: '#f4fff9', weight: 2 }} />}
        {route.length >= 2 && <Polyline positions={route} pathOptions={{ color: '#174d3f', weight: 5, opacity: 0.9 }} />}
        {!route.length && originPosition && destinationPosition && <Polyline positions={[originPosition, destinationPosition]} pathOptions={{ color: '#174d3f', weight: 3, dashArray: '6 8', opacity: 0.7 }} />}
        {visiblePlaces.map(place => {
          const isSelected = selectedPlace != null && placeId(place) === placeId(selectedPlace)
          return (
            <Marker key={placeId(place)} position={[place.lat, place.lon]} icon={isSelected ? selectedPlaceIcon : attractionIcon} eventHandlers={{ click: () => selectPlace(place) }}>
              <Popup>
                <b>{place.name}</b><br />{kindLabel(place.kind)}{place.category ? ` \u00b7 ${place.category}` : ''}<br />
                <a href={place.osmUrl || `https://www.openstreetmap.org/?mlat=${place.lat}&mlon=${place.lon}#map=15/${place.lat}/${place.lon}`} target="_blank" rel="noreferrer">Open in OpenStreetMap</a>
              </Popup>
            </Marker>
          )
        })}
        <FocusSelected place={selectedPlace} />
        <FitPlaces points={fitPoints} />
      </MapContainer>

      <div className="route-map-summary">
        <span><MapPin size={14} /> {originLabel || 'Starting point'} → {destinationLabel || 'Destination'}</span>
        <span>{routeLoading ? 'Loading route…' : routeSummary || 'Route distance will appear when the route service returns it.'}</span>
        <small>{routeNote || 'Map tiles © OpenStreetMap contributors. Roads and driving time by OSRM.'}</small>
      </div>

      <form className="map-manual-add" onSubmit={addManual}>
        <label>
          Add a place near the destination
          <input value={manual} onChange={event => setManual(event.target.value)} placeholder="Cafe, station, hotel area…" disabled={!destination || manualBusy} />
        </label>
        <button type="submit" disabled={!destination || !manual.trim() || manualBusy}>{manualBusy ? 'Adding…' : 'Add to map'}</button>
      </form>

      <div className="map-nearby-list">
        <h4>Nearby places</h4>
        <p className="map-list-hint">Select a marker on the map or a place in this list. Both views highlight the same place.</p>
        <div className="place-filters" role="group" aria-label="Filter nearby places by type">
          {([['all', 'All'], ['attraction', 'Attractions'], ['restaurant', 'Food'], ['hotel', 'Hotels']] as const).map(([value, label]) => (
            <button key={value} type="button" className={kindFilter === value ? 'filter-chip is-active' : 'filter-chip'} aria-pressed={kindFilter === value} onClick={() => changeFilter(value)}>{label}</button>
          ))}
        </div>
        {placesLoading && <p role="status">Loading nearby places…</p>}
        {placesError && <p className="route-map-note" role="status">{placesError}</p>}
        {visiblePlaces.length ? (
          <ul className="place-list" aria-label="Nearby places list">
            {visiblePlaces.map(place => {
              const id = placeId(place)
              const isSelected = selectedPlace != null && id === placeId(selectedPlace)
              return (
                <li key={id} className={isSelected ? 'place-item is-selected' : 'place-item'}>
                  <button type="button" className="place-select" aria-pressed={isSelected} onClick={() => selectPlace(place)}>
                    <strong>{place.name}</strong>
                    <small>{kindLabel(place.kind)}{place.category ? ` · ${place.category.replace(/_/g, ' ')}` : ''}</small>
                  </button>
                  <a href={place.osmUrl || `https://www.openstreetmap.org/?mlat=${place.lat}&mlon=${place.lon}#map=15/${place.lat}/${place.lon}`} target="_blank" rel="noreferrer" aria-label={`Open ${place.name} in OpenStreetMap`}>Open <ExternalLink size={12} /></a>
                </li>
              )
            })}
          </ul>
        ) : !placesError && !placesLoading && <p>{kindFilter === 'all' ? 'No nearby places were returned for these coordinates. Try a wider search or add a named place above.' : 'No places of this type were returned. Choose All to see every place.'}</p>}
        {selectedPlace && (
          <article className="place-detail-card" aria-live="polite" aria-label={`Details for ${selectedPlace.name}`}>
            <PlacePhoto place={selectedPlace} fallbackLabel={`No venue photo available for ${selectedPlace.name}`} />
            <div className="place-detail-body">
              <span className="place-detail-kind">{kindLabel(selectedPlace.kind)}{selectedPlace.category ? ` · ${selectedPlace.category.replace(/_/g, ' ')}` : ''}</span>
              <h5>{selectedPlace.name}</h5>
              <p className="place-detail-location">
                <MapPin size={13} /> {selectedPlace.address || `${selectedPlace.lat.toFixed(4)}, ${selectedPlace.lon.toFixed(4)}`}
              </p>
              <p>{selectedPlace.description || 'OpenStreetMap has no description for this place. TripMate does not invent venue facts.'}</p>
              <p className="place-detail-source">Source: OpenStreetMap · © OpenStreetMap contributors</p>
              <div className="place-detail-links">
                <a href={selectedPlace.osmUrl || `https://www.openstreetmap.org/?mlat=${selectedPlace.lat}&mlon=${selectedPlace.lon}#map=15/${selectedPlace.lat}/${selectedPlace.lon}`} target="_blank" rel="noreferrer">View on OpenStreetMap <ExternalLink size={12} /></a>
                {selectedPlace.website && <a href={selectedPlace.website} target="_blank" rel="noreferrer">Provider website <ExternalLink size={12} /></a>}
                {props.onAddAttraction && <button type="button" className="text-link" onClick={() => props.onAddAttraction?.({ title: selectedPlace.name, location: selectedPlace.address || selectedPlace.name })}>Add to itinerary</button>}
              </div>
            </div>
          </article>
        )}
        {attractionLabels.length > 0 && <p className="map-itinerary-attractions">Planned stops: {attractionLabels.join(', ')}</p>}
      </div>

      <div className="map-weather-panel">
        <h4><CloudSun size={16} /> Destination weather</h4>
        {weatherError && <p role="status">{weatherError}</p>}
        {weather.length ? (
          <ul>
            {(hasTripDates ? weather.filter(day => day.date >= startDate && day.date <= endDate) : weather.slice(0, Math.min(days, 7))).map(day => (
              <li key={day.date}>
                <span><CalendarDays size={13} /> {day.date}</span>
                <b>{Math.round(day.temp_max_c)}° / {Math.round(day.temp_min_c)}°</b>
                <small>{day.condition} · rain {Math.round(day.precipitation_chance)}% · wind {Math.round(day.wind_kph)} km/h</small>
              </li>
            ))}
          </ul>
        ) : !weatherError && <p>Weather will appear here when the service returns it.</p>}
        <p className="map-weather-note">{hasTripDates ? `Forecast for ${startDate} to ${endDate}. ` : 'Forecast for the next days. '}{travellers} traveller(s) · weather is a forecast, not a guarantee.</p>
      </div>

      <div className="map-route-actions">
        {localTransitUrl && <a href={localTransitUrl} target="_blank" rel="noreferrer"><Navigation size={14} /> Local transit directions</a>}
        <span><ArrowRightLeft size={14} /> Route data © OpenStreetMap contributors via OSRM</span>
      </div>
    </section>
  )
}
