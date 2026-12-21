import { useState } from 'react'
import { Heart, MapPin } from 'lucide-react'
import type { CuratedPlace } from './DestinationExplorer'

type CuratedPlaceCardProps = {
  place: CuratedPlace
  index: number
  saved: string[]
  onToggleSaved: (name: string) => void
  onBook: (name: string, region: string) => void
}

function placeFacts(place: CuratedPlace): string[] {
  const facts = [`${place.name} is a ${place.type.toLowerCase()} destination in ${place.region}.`]
  if (place.days) {
    facts.push(`TripMate suggests about ${place.days} for this stop.`)
  } else {
    facts.push(`It is one of TripMate's ${place.type} picks in ${place.region}.`)
  }
  if (place.nearby.length > 0) {
    facts.push(`Nearby places to visit: ${place.nearby.join(', ')}.`)
  } else {
    facts.push('Check local timings, tickets, and travel advisories before you go.')
  }
  return facts
}

export default function CuratedPlaceCard({
  place,
  index,
  saved,
  onToggleSaved,
  onBook,
}: CuratedPlaceCardProps) {
  const [open, setOpen] = useState(false)
  const isSaved = saved.includes(place.name)
  const facts = placeFacts(place)
  return (
    <article
      className={`destination-card card-${index}${open ? ' is-open' : ''}`}
      key={`${place.region}-${place.name}-${place.type}-${index}`}
      onClick={() => setOpen(value => !value)}
    >
      <div className="card-image" style={{ backgroundImage: `url(${place.image})` }} />
      <span className="card-number">0{index + 1}</span>
      <button
        className={isSaved ? 'save-place is-saved' : 'save-place'}
        aria-label={`${isSaved ? 'Remove' : 'Save'} ${place.name}`}
        onClick={event => {
          event.stopPropagation()
          onToggleSaved(place.name)
        }}
      >
        <Heart size={17} fill={isSaved ? 'currentColor' : 'none'} />
      </button>
      <div className="card-overlay" />
      <div className="card-info">
        <span>{place.type}</span>
        <h3>{place.name}</h3>
        <p>
          <MapPin size={13} /> {place.region}
        </p>
        {!open && place.nearby.length > 0 && (
          <ul className="curated-nearby" aria-label={`Nearby places in ${place.name}`}>
            {place.nearby.map(item => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        )}
        <button
          type="button"
          className="curated-facts-toggle"
          aria-expanded={open}
          aria-label={`${open ? 'Hide' : 'Show'} facts about ${place.name}`}
          onClick={event => {
            event.stopPropagation()
            setOpen(value => !value)
          }}
        >
          {open ? 'Hide facts' : 'Show facts'}
        </button>
        {open && (
          <ul className="curated-facts" aria-label={`Facts about ${place.name}`}>
            {facts.map(fact => (
              <li key={fact}>{fact}</li>
            ))}
          </ul>
        )}
        <button
          type="button"
          className="destination-detail-action"
          onClick={event => {
            event.stopPropagation()
            onBook(place.name, place.region)
          }}
        >
          Book the trip
        </button>
        <div className="card-bottom">
          <small>{place.days}</small>
        </div>
      </div>
    </article>
  )
}
