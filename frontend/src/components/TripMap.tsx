import { ArrowRightLeft, CalendarDays, CloudSun, Compass, ExternalLink, MapPin, Navigation } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { CircleMarker, MapContainer, Marker, Polyline, Popup, TileLayer, useMap } from 'react-leaflet'
import type { LatLngExpression } from 'leaflet'
import L from 'leaflet'
import { apiJson } from '../lib/api'

type Coordinates = { lat: number; lon: number }
type PlaceKind = 'hotel' | 'restaurant' | 'attraction' | 'place'
type MapPlace = { name: string; lat: number; lon: number; kind: PlaceKind; source?: string }
type WeatherDay = { date: string; temp_max_c: number; temp_min_c: number; condition: string; precipitation_chance: number; wind_kph: number }
type PlaceLike = Coordinates | { latitude: number; longitude: number; name?: string; label?: string | null }

const startIcon = L.divIcon({ className: 'trip-map-marker start', html: '<span>A</span>', iconSize: [30, 30], iconAnchor: [15, 15] })
const endIcon = L.divIcon({ className: 'trip-map-marker end', html: '<span>B</span>', iconSize: [30, 30], iconAnchor: [15, 15] })
const attractionIcon = L.divIcon({ className: 'trip-map-marker attraction', html: '<span>•</span>', iconSize: [22, 22], iconAnchor: [11, 11] })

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
  const [manual, setManual] = useState('')
  const [manualBusy, setManualBusy] = useState(false)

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
    setWeather([])
    setWeatherError('')
  }

  useEffect(() => {
    if (!destination) return
    const controller = new AbortController()

    apiJson<{ results?: Array<{ name: string; latitude: number; longitude: number; category?: string }> }>(
      `/api/places/nearby?latitude=${destination.lat}&longitude=${destination.lon}`,
      { signal: controller.signal },
      12000,
    )
      .then(data => {
        if (controller.signal.aborted) return
        setPlaces((data.results ?? []).map(item => ({ name: item.name, lat: item.latitude, lon: item.longitude, kind: 'attraction' as const, source: item.category })))
      })
      .catch(() => { if (!controller.signal.aborted) setPlacesError('Could not load nearby attractions. The route map is still available.') })
    return () => controller.abort()
  }, [destination])

  useEffect(() => {
    if (!destination) return
    const controller = new AbortController()

    apiJson<{ daily?: { time?: string[]; temperature_2m_max?: number[]; temperature_2m_min?: number[]; weather_code?: number[]; precipitation_probability_max?: Array<number | null>; wind_speed_10m_max?: number[] } }>(
      `/api/weather/forecast?latitude=${destination.lat}&longitude=${destination.lon}`,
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
  }, [days, destination])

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
      if (first) setPlaces(current => [{ name: first.name, lat: first.latitude, lon: first.longitude, kind: 'attraction' }, ...current.filter(item => item.name !== first.name)])
    } catch {
      setPlacesError('Could not add that place to the map. Try a clearer name or select it from suggestions.')
    } finally {
      setManualBusy(false)
      setManual('')
    }
  }

  const kindLabel = (kind: PlaceKind | undefined) => ({ hotel: 'Hotel area', restaurant: 'Food', attraction: 'Attraction', place: 'Place' })[kind ?? 'attraction']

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
        {places.map(place => (
          <Marker key={`${place.name}-${place.lat}-${place.lon}`} position={[place.lat, place.lon]} icon={attractionIcon}>
            <Popup>
              <b>{place.name}</b><br />{kindLabel(place.kind)}{place.source ? ` · ${place.source}` : ''}<br />
              <a href={`https://www.openstreetmap.org/?mlat=${place.lat}&mlon=${place.lon}#map=15/${place.lat}/${place.lon}`} target="_blank" rel="noreferrer">Open in OpenStreetMap</a>
            </Popup>
          </Marker>
        ))}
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
        {placesError && <p className="route-map-note" role="status">{placesError}</p>}
        {places.length ? (
          <ul>
            {places.slice(0, 8).map(place => (
              <li key={`${place.name}-${place.lat}`}>
                <span>{place.name}</span><small>{kindLabel(place.kind)}</small>
                <a href={`https://www.openstreetmap.org/?mlat=${place.lat}&mlon=${place.lon}#map=15/${place.lat}/${place.lon}`} target="_blank" rel="noreferrer" aria-label={`Open ${place.name} in OpenStreetMap`}>Open <ExternalLink size={12} /></a>
              </li>
            ))}
          </ul>
        ) : !placesError && <p>Nearby attractions will appear here when available.</p>}
        {attractionLabels.length > 0 && <p className="map-itinerary-attractions">Planned stops: {attractionLabels.join(', ')}</p>}
      </div>

      <div className="map-weather-panel">
        <h4><CloudSun size={16} /> Destination weather</h4>
        {weatherError && <p role="status">{weatherError}</p>}
        {weather.length ? (
          <ul>
            {weather.slice(0, Math.min(days, 7)).map(day => (
              <li key={day.date}>
                <span><CalendarDays size={13} /> {day.date}</span>
                <b>{Math.round(day.temp_max_c)}° / {Math.round(day.temp_min_c)}°</b>
                <small>{day.condition} · rain {Math.round(day.precipitation_chance)}% · wind {Math.round(day.wind_kph)} km/h</small>
              </li>
            ))}
          </ul>
        ) : !weatherError && <p>Weather will appear here when the service returns it.</p>}
        <p className="map-weather-note">{travellers} traveller(s) · weather is a forecast, not a guarantee.</p>
      </div>

      <div className="map-route-actions">
        {localTransitUrl && <a href={localTransitUrl} target="_blank" rel="noreferrer"><Navigation size={14} /> Local transit directions</a>}
        <span><ArrowRightLeft size={14} /> Route data © OpenStreetMap contributors via OSRM</span>
      </div>
    </section>
  )
}
