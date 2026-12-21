import { ArrowUpRight, Heart, MapPin } from 'lucide-react'
import type { CuratedPlace } from './DestinationExplorer'

type CuratedPlaceCardProps = {
  place: CuratedPlace
  index: number
  saved: string[]
  onToggleSaved: (name: string) => void
  onExplore: (name: string, place: null) => void
  onPlan: (name: string, place: null) => void
}

export default function CuratedPlaceCard({
  place,
  index,
  saved,
  onToggleSaved,
  onExplore,
  onPlan,
}: CuratedPlaceCardProps) {
  const isSaved = saved.includes(place.name)
  return (
    <article className={`destination-card card-${index}`} key={`${place.region}-${place.name}-${place.type}-${index}`}>
      <div className="card-image" style={{ backgroundImage: `url(${place.image})` }} />
      <span className="card-number">0{index + 1}</span>
      <button
        className={isSaved ? 'save-place is-saved' : 'save-place'}
        aria-label={`${isSaved ? 'Remove' : 'Save'} ${place.name}`}
        onClick={() => onToggleSaved(place.name)}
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
        {place.nearby.length > 0 && (
          <ul className="curated-nearby" aria-label={`Nearby places in ${place.name}`}>
            {place.nearby.map(item => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        )}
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
  )
}
