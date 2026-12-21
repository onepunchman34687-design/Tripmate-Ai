import { ArrowUpRight, Search } from 'lucide-react'
import CuratedPlaceCard from './CuratedPlaceCard'
import { useMemo, useState } from 'react'
import { useDestinationSearch } from '../lib/destinationSearch'
import type { DestinationResult } from '../lib/destinationSearch'
import type { Place } from '../types/travel'
import { PREFERENCE_CATEGORIES, PREFERENCE_PLACES } from '../data/preferencePlaces'

export type CuratedPlace = {
  name: string
  region: string
  state: string
  states?: string[]
  type: string
  image: string
  days: string
  nearby: string[]
}

type Props = {
  curated: CuratedPlace[]
  query: string
  onQueryChange: (value: string) => void
  onPlan: (destination: string, place: Place | null) => void
  onExplore: (name: string, place: Place | null) => void
  onBook: (destination: string, region?: string) => void
  saved: string[]
  onToggleSaved: (name: string) => void
  showSearch?: boolean
  showStateFilter?: boolean
  onExploreAll?: () => void
  onStateTrip?: () => void
  carousel?: boolean
  preferenceMode?: boolean
}

export default function DestinationExplorer({ curated, query, onQueryChange, onPlan, onExplore, onBook, saved, onToggleSaved, showSearch = true, showStateFilter = false, onExploreAll, onStateTrip, carousel = false, preferenceMode = false }: Props) {
  const [selectedCategories, setSelectedCategories] = useState<string[]>([])
  const [page, setPage] = useState(0)
  const { status, results, error, retry, attribution } = useDestinationSearch(query, true)
  const hasQuery = query.trim().length >= 3
  const [stateFilter, setStateFilter] = useState('all')
  const baseCurated: CuratedPlace[] = preferenceMode
    ? PREFERENCE_PLACES
        .filter(place => selectedCategories.length === 0 || selectedCategories.includes(place.category))
        .map(place => ({
          name: place.name,
          region: place.location,
          state: place.states[0] ?? '',
          states: place.states,
          type: place.category,
          image: `https://picsum.photos/seed/${encodeURIComponent(place.name)}/600/400`,
          days: '',
          nearby: [],
        }))
    : curated
  const states = useMemo(() => Array.from(new Set(baseCurated.flatMap(place => place.states && place.states.length ? place.states : [place.state]))).sort(), [baseCurated])
  const placeStates = (place: CuratedPlace) => place.states && place.states.length ? place.states : [place.state]
  const filteredCurated = stateFilter === 'all' ? baseCurated : baseCurated.filter(place => placeStates(place).includes(stateFilter))
  const pageSize = 3
  const maxPage = Math.max(0, Math.ceil(filteredCurated.length / pageSize) - 1)
  const safePage = Math.min(page, maxPage)


  return (
    <section id="discover" className="discover section-shell">
      <div className="section-heading">
        <div>
          <span className="eyebrow">FIND YOUR KIND OF ELSEWHERE</span>
          <h2>Somewhere to <em>begin.</em></h2>
        </div>
      </div>

      {showSearch && (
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
      )}

      {hasQuery && showSearch && (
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

      <div className="curated-heading-row">
        <div className="curated-heading">
          <span className="eyebrow">CURATED INSPIRATION</span>
          <p>Editorial picks to start ideas. These are not live search results and have no verified prices or availability.</p>
        </div>
        <div className="curated-heading-actions">
          {onStateTrip && (
            <button type="button" className="button button-outline" onClick={onStateTrip}>
              Start state trip
            </button>
          )}
          {onExploreAll && (
            <button type="button" className="button button-dark" onClick={onExploreAll}>
              Explore all places <ArrowUpRight size={14} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {preferenceMode && (
        <div className="preference-row">
          <span className="preference-label">Preferences</span>
          <div className="preference-chips">
            {PREFERENCE_CATEGORIES.map(category => (
              <button
                type="button"
                key={category}
                className={selectedCategories.includes(category) ? 'preference-chip is-active' : 'preference-chip'}
                aria-pressed={selectedCategories.includes(category)}
                onClick={() =>
                  setSelectedCategories(prev => (prev.includes(category) ? [] : [category]))
                }
              >
                {category}
              </button>
            ))}
          </div>
        </div>
      )}

      {showStateFilter && (
        <div className="curated-filter-row">
          <label htmlFor="curated-state-filter">Filter by state</label>
          <select
            id="curated-state-filter"
            value={stateFilter}
            onChange={event => setStateFilter(event.target.value)}
          >
            <option value="all">All states</option>
            {states.map(state => (
              <option key={state} value={state}>
                {state}
              </option>
            ))}
          </select>
        </div>
      )}

      {carousel ? (
        <div className="curated-carousel">
          <div className="curated-carousel-track" style={{ transform: `translateX(-${safePage * 100}%)` }}>
            {Array.from({ length: maxPage + 1 }).map((_, pageIndex) => (
              <div className="curated-carousel-page" key={pageIndex}>
                {filteredCurated
                  .slice(pageIndex * pageSize, pageIndex * pageSize + pageSize)
                  .map((place, j) => {
                    const index = pageIndex * pageSize + j
                    return (
                      <CuratedPlaceCard
                        key={`${place.region}-${place.name}-${place.type}-${index}`}
                        place={place}
                        index={index}
                        saved={saved}
                        onToggleSaved={onToggleSaved}
                        onBook={onBook}
                      />
                    )
                  })}
              </div>
            ))}
          </div>
          <div className="curated-carousel-controls">
            <button type="button" disabled={safePage === 0} onClick={() => setPage(Math.max(0, safePage - 1))}>
              Previous
            </button>
            <span>{safePage + 1} / {maxPage + 1}</span>
            <button type="button" disabled={safePage === maxPage} onClick={() => setPage(Math.min(maxPage, safePage + 1))}>
              Next
            </button>
          </div>
        </div>
      ) : (
        <div className="destination-grid curated-grid">
          {filteredCurated.map((place, index) => (
            <CuratedPlaceCard
              key={`${place.region}-${place.name}-${place.type}-${index}`}
              place={place}
              index={index}
              saved={saved}
              onToggleSaved={onToggleSaved}
              onBook={onBook}
            />
          ))}
        </div>
      )}
    </section>
  )
}
