import { useState } from 'react'
import { MapPin, X } from 'lucide-react'
import { useDestinationSearch } from '../lib/destinationSearch'
import type { Place } from '../types/travel'

type Props = {
  id: string
  label: string
  value: string
  placeholder: string
  onChange: (value: string) => void
  onSelect: (place: Place) => void
  onClear: () => void
  selected: Place | null
  error?: string
}

export default function DestinationSearch({ id, label, value, placeholder, onChange, onSelect, onClear, selected, error }: Props) {
  const [open, setOpen] = useState(false)
  const { status, results, error: searchError, retry, attribution } = useDestinationSearch(value, open)
  const showPanel = open && value.trim().length >= 3

  return (
    <div className="destination-search">
      <label htmlFor={id}>{label}</label>
      <span className="destination-input">
        <MapPin size={16} aria-hidden="true" />
        <input
          id={id}
          value={value}
          placeholder={placeholder}
          autoComplete="off"
          minLength={2}
          maxLength={100}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
          onChange={event => {
            onChange(event.target.value)
            setOpen(true)
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={event => {
            if (event.key === 'Escape') setOpen(false)
          }}
        />
        {value && (
          <button
            type="button"
            className="input-clear"
            aria-label={`Clear ${label.toLowerCase()}`}
            onClick={() => {
              onClear()
              setOpen(false)
            }}
          >
            <X size={14} />
          </button>
        )}
      </span>
      {error && (
        <span className="field-error" id={`${id}-error`} role="alert">
          {error}
        </span>
      )}
      {selected && !showPanel && (
        <small className="selected-place">
          Selected coordinates: {selected.latitude.toFixed(3)}, {selected.longitude.toFixed(3)} · OpenStreetMap
        </small>
      )}
      {showPanel && (
        <div className="location-panel" role="listbox" aria-label={`${label} search results`}>
          {status === 'loading' && (
            <p className="search-status" role="status">
              Searching OpenStreetMap…
            </p>
          )}
          {status === 'error' && (
            <div className="search-status search-error" role="alert">
              <span>{searchError}</span>
              <button type="button" className="text-link" onClick={retry}>
                Retry search
              </button>
            </div>
          )}
          {status === 'empty' && <p className="search-status">No matching places. Try a city, region, or country name.</p>}
          {status === 'ready' &&
            results.map((place, index) => (
              <button
                type="button"
                role="option"
                aria-selected={false}
                key={`${place.latitude}-${place.longitude}-${index}`}
                onClick={() => {
                  onSelect(place)
                  setOpen(false)
                }}
              >
                <strong>{place.name}</strong>
                <small>{place.label}</small>
              </button>
            ))}
          <p className="search-attribution">{attribution}</p>
        </div>
      )}
    </div>
  )
}
