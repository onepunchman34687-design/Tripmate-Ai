import { ArrowUpRight, Heart, MapPin, Search } from 'lucide-react'
import { useDestinationSearch } from '../lib/destinationSearch'
import type { DestinationResult } from '../lib/destinationSearch'
import type { Place } from '../types/travel'

export type CuratedPlace = {
  name: string
  region: string
  type: string
  image: string
  days: string
}

type Props = {
  curated: CuratedPlace[]
  query: string
  onQueryChange: (value: string) => void
  onPlan: (destination: string, place: Place | null) => void
  onExplore: (name: string, place: Place | null) => void
  saved: string[]
  onToggleSaved: (name: string) => void
}

export default function DestinationExplorer({ curated, query, onQueryChange, onPlan, onExplore, saved, onToggleSaved }: Props) {
  const { status, results, error, retry, attribution } = useDestinationSearch(query, true)
  const hasQuery = query.trim().length >= 3

  return (
    <section id="discover" className="discover section-shell">
      <div className="section-heading">
        <div>
          <span className="eyebrow">FIND YOUR KIND OF ELSEWHERE</span>
          <h2>Somewhere to <em>begin.</em></h2>
        </div>
      </div>

      <form
        className="discover-search"
        role="search"
        onSubmit={event => event.preventDefault()}
        aria-label="Destination search"
      >
        <label htmlFor="destination-query">Search destinations</label>
        <span className="discover-search-input">
          <Search size={17} aria-hidden="true" />
          <input
            id="destination-query"
            value={query}
            placeholder="Search a city, region, or country"
            autoComplete="off"
            onChange={event => onQueryChange(event.target.value)}
          />
        </span>
        <p className="discover-search-help">
          Search results come from OpenStreetMap and are not travel offers or availability. Curated inspiration below is
          separate editorial content.
        </p>
      </form>

      {hasQuery && (
        <section className="search-results" aria-label="Destination search results">
          {status === 'loading' && (
            <p className="search-status" role="status">
              Searching OpenStreetMap…
            </p>
          )}
          {status === 'error' && (
            <div className="search-status search-error" role="alert">
              <span>{error}</span>
              <button type="button" className="text-link" onClick={retry}>
                Retry search
              </button>
            </div>
          )}
          {status === 'empty' && (
            <div className="search-status">
              <span>No matching places for “{query.trim()}”. Try another spelling, city, or region.</span>
            </div>
          )}
          {status === 'ready' && (
            <ul className="search-result-list">
              {results.map((place: DestinationResult, index) => (
                <li key={`${place.latitude}-${place.longitude}-${index}`}>
                  <div>
                    <strong>{place.name}</strong>
                    <span>{place.label}</span>
                    <small>
                      OpenStreetMap · {place.latitude.toFixed(3)}, {place.longitude.toFixed(3)}
                    </small>
                  </div>
                  <div className="search-result-actions">
                    <button type="button" className="text-link" onClick={() => onExplore(place.name, place)}>
                      View map
                    </button>
                    <button
                      type="button"
                      className="button button-dark"
                      onClick={() =>
                        onPlan(place.name, {
                          name: place.name,
                          label: place.label,
                          latitude: place.latitude,
                          longitude: place.longitude,
                        })
                      }
                    >
                      Plan trip <ArrowUpRight size={14} />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
          <p className="search-attribution">{attribution}</p>
        </section>
      )}

      <div className="curated-heading">
        <span className="eyebrow">CURATED INSPIRATION</span>
        <p>Editorial picks to start ideas. These are not live search results and have no verified prices or availability.</p>
      </div>

      <div className="destination-grid curated-grid">
        {curated.map((place, index) => (
          <article className={`destination-card card-${index}`} key={place.name}>
            <div className="card-image" style={{ backgroundImage: `url(${place.image})` }} />
            <span className="card-number">0{index + 1}</span>
            <button
              className={saved.includes(place.name) ? 'save-place is-saved' : 'save-place'}
              aria-label={`${saved.includes(place.name) ? 'Remove' : 'Save'} ${place.name}`}
              onClick={() => onToggleSaved(place.name)}
            >
              <Heart size={17} fill={saved.includes(place.name) ? 'currentColor' : 'none'} />
            </button>
            <div className="card-overlay" />
            <div className="card-info">
              <span>{place.type}</span>
              <h3>{place.name}</h3>
              <p>
                <MapPin size={13} /> {place.region}
              </p>
              <button className="destination-detail-action" onClick={() => onExplore(place.name, null)}>
                Explore map &amp; weather
              </button>
              <div className="card-bottom">
                <small>{place.days}</small>
                <button aria-label={`Plan trip to ${place.name}`} onClick={() => onPlan(place.name, null)}>
                  <ArrowUpRight size={19} />
                </button>
              </div>
            </div>
          </article>
        ))}
      </div>
    </section>
  )
}
