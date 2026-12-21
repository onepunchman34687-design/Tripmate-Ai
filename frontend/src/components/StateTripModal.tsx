import { useMemo, useState } from 'react'
import { PREFERENCE_CATEGORIES, PREFERENCE_PLACES } from '../data/preferencePlaces'

type Props = {
  onClose: () => void
  onBook?: (name: string, region?: string) => void
}

const ALL_STATES = Array.from(new Set(PREFERENCE_PLACES.flatMap(place => place.states))).sort()

export default function StateTripModal({ onClose, onBook }: Props) {
  const [step, setStep] = useState<'preferences' | 'trip'>('preferences')
  const [selected, setSelected] = useState<string[]>([])
  const [state, setState] = useState(ALL_STATES[0] ?? '')

  const availableStates = useMemo(() => {
    if (selected.length === 0) return ALL_STATES
    const states = new Set<string>()
    PREFERENCE_PLACES.forEach(place => {
      if (selected.includes(place.category)) place.states.forEach(item => states.add(item))
    })
    return Array.from(states).sort()
  }, [selected])

  const activeState = availableStates.includes(state) ? state : availableStates[0] ?? ''

  const matchingPlaces = useMemo(
    () =>
      PREFERENCE_PLACES.filter(
        place => selected.includes(place.category) && place.states.includes(activeState),
      ),
    [activeState, selected],
  )

  const stateImage = `https://picsum.photos/seed/${encodeURIComponent(`${activeState} state`)}/1200/480`

  function toggleCategory(category: string) {
    setSelected(prev =>
      prev.includes(category) ? prev.filter(item => item !== category) : [...prev, category],
    )
  }

  return (
    <div className="places-portal state-trip-portal" role="dialog" aria-modal="true" aria-label="State trip">
      <div className="places-portal-header">
        <h2>{step === 'preferences' ? 'Start state trip' : 'State trip'}</h2>
        <div className="state-trip-header-actions">
          {step === 'trip' && onBook && (
            <button
              type="button"
              className="button button-dark"
              onClick={() => onBook(activeState, `${activeState}, India`)}
            >
              Book trip!
            </button>
          )}
          <button type="button" className="button button-ghost" onClick={onClose}>
            Close
          </button>
        </div>
      </div>

      {step === 'preferences' ? (
        <section className="state-trip-step">
          <span className="eyebrow">STEP 1</span>
          <h3>Choose your preferences</h3>
          <p className="state-trip-help">Pick one or more preferences. Next will show places in the chosen state.</p>
          <div className="state-trip-state-row">
            <label htmlFor="state-trip-state">State</label>
            <select
              id="state-trip-state"
              value={activeState}
              onChange={event => setState(event.target.value)}
            >
              {availableStates.map(item => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </div>
          <p className="state-trip-label">Preferences</p>
          <div className="state-trip-preferences" role="group" aria-label="Preferences">
            {PREFERENCE_CATEGORIES.map(category => {
              const active = selected.includes(category)
              return (
                <button
                  type="button"
                  key={category}
                  className={`preference-chip${active ? ' is-active' : ''}${category.length > 16 ? ' is-wide' : ''}`}
                  aria-pressed={active}
                  onClick={() => toggleCategory(category)}
                >
                  {category}
                </button>
              )
            })}
          </div>
          <div className="state-trip-actions">
            <button
              type="button"
              className="button button-dark"
              disabled={selected.length === 0 || !activeState}
              onClick={() => setStep('trip')}
            >
              Next
            </button>
          </div>
        </section>
      ) : (
        <section className="state-trip-step state-trip-result" aria-labelledby="state-trip-result-title">
          <span className="eyebrow">YOUR STATE TRIP</span>
          <h3 id="state-trip-result-title">Your state trip!</h3>
          <div
            className="state-trip-hero"
            role="img"
            aria-label={`${activeState} picture`}
            style={{ backgroundImage: `url(${stateImage})` }}
          />
          <p className="state-trip-state">
            State: <strong>{activeState}</strong>
          </p>
          <p className="state-trip-chosen">Preferred preferences: {selected.join(', ')}</p>
          {matchingPlaces.length > 0 ? (
            <ul className="state-trip-places" aria-label="Preferred places">
              {matchingPlaces.map(place => (
                <li key={`${place.name}-${place.location}-${place.category}`}>
                  <div
                    className="state-trip-place-image"
                    role="img"
                    aria-label={`${place.name} picture`}
                    style={{
                      backgroundImage: `url(https://picsum.photos/seed/${encodeURIComponent(place.name)}/600/400)`,
                    }}
                  />
                  <div className="state-trip-place-body">
                    <strong>{place.name}</strong>
                    <small>
                      {place.location} · {place.category}
                    </small>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="state-trip-help">No places match these preferences in this state.</p>
          )}
          <div className="state-trip-actions">
            <button type="button" className="button button-ghost" onClick={() => setStep('preferences')}>
              Back
            </button>
          </div>
        </section>
      )}
    </div>
  )
}
