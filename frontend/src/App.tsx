import { useEffect, useState } from 'react'
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  Check,
  Compass,
  Globe2,
  KeyRound,
  MapPin,
  Menu,
  Pencil,
  Plane,
  Plus,
  Search,
  Sparkles,
  UserRound,
  Wallet,
  X,
} from 'lucide-react'
import type { User } from '@supabase/supabase-js'
import ApiSettingsPanel from './components/ApiSettingsPanel'
import AuthPanel from './components/AuthPanel'
import DestinationDetailModal from './components/DestinationDetailModal'
import BookingModal from './components/BookingModal'
import DestinationExplorer from './components/DestinationExplorer'
import type { CuratedPlace } from './components/DestinationExplorer'
import PlannerModal from './components/PlannerModal'
import { apiJson, messageForApiError } from './lib/api'
import { aiRequestHeaders, aiSettingsSummary, clearAiSettings, readAiSettings, writeAiSettings } from './lib/aiSettings'
import type { AiSettings } from './lib/aiSettings'
import { mergeRegeneratedDay, normalizeTrip, readLocalTrips, tripDraftFrom, tripRecord, upsertLocalTrip, writeLocalTrips } from './lib/trips'
import { formatMoney } from './lib/format'
import { hasErrors, tripDays, validateTripDraft } from './lib/validation'
import { supabase } from './lib/supabase'
import type { BudgetEstimate, ItineraryProposal, Place, Trip, TripDraft } from './types/travel'
import { CURATED_PLACES } from './data/curatedPlaces'
import './App.css'
import './planning.css'

const curated: CuratedPlace[] = CURATED_PLACES

function emptyDraft(): TripDraft {
  return {
    from: '',
    destination: '',
    start: '',
    end: '',
    travellers: 2,
    budget: 30000,
    style: 'Balanced',
    interests: 'Food, culture',
    currency: 'INR',
    originCoords: null,
    destinationCoords: null,
  }
}

function splitInterests(value: string): string[] {
  return value
    .split(',')
    .map(item => item.trim())
    .filter(Boolean)
}

function App() {
  const [menuOpen, setMenuOpen] = useState(false)
  const [plannerOpen, setPlannerOpen] = useState(false)
  const [authOpen, setAuthOpen] = useState(false)
  const [apiOpen, setApiOpen] = useState(false)
  const [aiSettings, setAiSettings] = useState<AiSettings>(readAiSettings)
  const [detail, setDetail] = useState<{ name: string; place: Place | null } | null>(null)
  const [exploreOpen, setExploreOpen] = useState(false)
  const [booking, setBooking] = useState<{ name: string; region?: string } | null>(null)
  const [user, setUser] = useState<User | null>(null)
  const [editingTripId, setEditingTripId] = useState<string | null>(null)
  const [trips, setTrips] = useState<Trip[]>(readLocalTrips)
  const [query, setQuery] = useState('')
  const [saved, setSaved] = useState<string[]>([])
  const [notice, setNotice] = useState('')
  const [trip, setTrip] = useState<TripDraft>(emptyDraft)
  const [estimate, setEstimate] = useState<BudgetEstimate | null>(null)
  const [estimateLoading, setEstimateLoading] = useState(false)
  const [estimateError, setEstimateError] = useState('')
  const [estimateAttempt, setEstimateAttempt] = useState(0)
  const [plannerLoading, setPlannerLoading] = useState(false)
  const [plannerError, setPlannerError] = useState('')
  const [proposal, setProposal] = useState<ItineraryProposal | null>(null)
  const [regeneratingDay, setRegeneratingDay] = useState<number | null>(null)
  const [dayErrors, setDayErrors] = useState<Record<number, string>>({})
  const [saving, setSaving] = useState(false)

  const days = tripDays(trip.start, trip.end)
  const invalidEstimateInput =
    !Number.isInteger(trip.travellers) ||
    trip.travellers < 1 ||
    trip.travellers > 30 ||
    !Number.isFinite(trip.budget) ||
    trip.budget <= 0 ||
    trip.budget > 100_000_000

  function showNotice(message: string) {
    setNotice(message)
    window.setTimeout(() => setNotice(''), 6000)
  }

  useEffect(() => {
    const client = supabase
    if (!client) return
    let active = true
    const loadTrips = async (currentUser: User | null) => {
      if (!active) return
      setUser(currentUser)
      if (!currentUser) {
        setTrips(readLocalTrips())
        return
      }
      const { data, error } = await client
        .from('trips')
        .select('id,created_at,trip_data')
        .order('updated_at', { ascending: false })
      if (!active) return
      if (error || !data) {
        setTrips([])
        showNotice('Could not load saved trips from Supabase. Check the project configuration.')
        return
      }
      setTrips(
        data.map(row =>
          normalizeTrip({
            ...(row.trip_data && typeof row.trip_data === 'object' ? (row.trip_data as Record<string, unknown>) : {}),
            id: row.id,
            created: row.created_at,
          }),
        ),
      )
    }
    void client.auth
      .getSession()
      .then(({ data }) => loadTrips(data.session?.user ?? null))
      .catch(() => loadTrips(null))
    const {
      data: { subscription },
    } = client.auth.onAuthStateChange((_event, session) => {
      window.setTimeout(() => void loadTrips(session?.user ?? null), 0)
    })
    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [])

  useEffect(() => {
    if (!plannerOpen || invalidEstimateInput) return
    const travellers = trip.travellers
    const budget = trip.budget
    const controller = new AbortController()
    const timer = window.setTimeout(() => {
      setEstimateLoading(true)
      setEstimateError('')
      apiJson<BudgetEstimate>(
        '/api/budget/estimate',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            days: days ?? 3,
            travellers,
            budget,
            style: trip.style,
            currency: trip.currency,
          }),
        },
        12000,
      )
        .then(result => {
          if (!controller.signal.aborted) setEstimate(result)
        })
        .catch((error: unknown) => {
          if (controller.signal.aborted) return
          setEstimate(null)
          setEstimateError(messageForApiError(error, 'Could not calculate a rough estimate. Please retry.'))
        })
        .finally(() => {
          if (!controller.signal.aborted) setEstimateLoading(false)
        })
    }, 300)
    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [plannerOpen, invalidEstimateInput, days, trip.travellers, trip.budget, trip.style, trip.currency, estimateAttempt])

  function startNewTrip(destination = '', place: Place | null = null) {
    setEditingTripId(null)
    setProposal(null)
    setDayErrors({})
    setPlannerError('')
    setRegeneratingDay(null)
    setTrip({ ...emptyDraft(), destination, destinationCoords: place })
    setPlannerOpen(true)
  }

  function openTrip(item: Trip) {
    setTrip(tripDraftFrom(item))
    setEditingTripId(item.id)
    setProposal(item.itinerary)
    setPlannerError('')
    setDayErrors({})
    setPlannerOpen(true)
  }

  function updateTrip(next: TripDraft) {
    setTrip(next)
    setPlannerError('')
  }

  async function generateItinerary(focusDay?: number) {
    const errors = validateTripDraft(trip)
    if (hasErrors(errors)) {
      setPlannerError('Fix the highlighted trip fields before generating an itinerary.')
      return
    }
    if (regeneratingDay !== null || plannerLoading) return
    if (focusDay) {
      setRegeneratingDay(focusDay)
      setDayErrors(current => {
        const next = { ...current }
        delete next[focusDay]
        return next
      })
    } else {
      setPlannerLoading(true)
    }
    setPlannerError('')
    try {
      const headers = aiRequestHeaders(aiSettings)
      const result = await apiJson<ItineraryProposal>(
        '/api/planner/itineraries',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...headers },
          body: JSON.stringify({
            origin: trip.from.trim(),
            destination: trip.destination.trim(),
            start_date: trip.start || null,
            end_date: trip.end || null,
            travellers: trip.travellers,
            budget: trip.budget,
            currency: trip.currency,
            style: trip.style,
            interests: splitInterests(trip.interests),
            focus_day: focusDay ?? null,
            ai_provider: aiSettings.provider,
          }),
        },
        75_000,
      )
      if (focusDay) {
        setProposal(current => {
          if (!current) return result
          return mergeRegeneratedDay(current, result, focusDay)
        })
      } else {
        setProposal(result)
      }
      showNotice(
        focusDay
          ? `Day ${focusDay} suggestions refreshed. Your edits on other days were kept. Check details before travel.`
          : `${trip.destination} itinerary ready. These are AI suggestions, not verified facts.`,
      )
    } catch (error) {
      const message = messageForApiError(error, 'The itinerary service failed. Please retry.')
      if (focusDay) setDayErrors(current => ({ ...current, [focusDay]: message }))
      else setPlannerError(message)
    } finally {
      setPlannerLoading(false)
      setRegeneratingDay(null)
    }
  }

  async function saveTrip() {
    const errors = validateTripDraft(trip)
    if (hasErrors(errors)) {
      setPlannerError('Fix the highlighted trip fields before saving.')
      return
    }
    setSaving(true)
    setPlannerError('')
    const previous = editingTripId ? trips.find(item => item.id === editingTripId) : undefined
    let item: Trip = {
      id: editingTripId ?? crypto.randomUUID(),
      from: trip.from.trim(),
      destination: trip.destination.trim(),
      start: trip.start,
      end: trip.end,
      travellers: trip.travellers,
      budget: trip.budget,
      style: trip.style,
      interests: splitInterests(trip.interests),
      created: previous?.created ?? new Date().toISOString(),
      currency: trip.currency,
      originCoords: trip.originCoords,
      destinationCoords: trip.destinationCoords,
      itinerary: proposal,
    }
    try {
      const checked = await apiJson<{ trip_data: unknown }>(
        '/api/trips/validate',
        { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(item) },
        5000,
      )
      if (checked.trip_data) item = normalizeTrip({ ...item, ...(checked.trip_data as Record<string, unknown>) })
    } catch {
      // Saving must still work when the API is offline. The browser payload is valid by construction.
    }

    try {
      if (supabase && user) {
        const payload = tripRecord(item, user.id)
        const query = editingTripId
          ? supabase.from('trips').update(payload).eq('id', editingTripId).eq('owner_id', user.id)
          : supabase.from('trips').insert(payload)
        const { data, error } = await query.select('id,created_at,trip_data').maybeSingle()
        if (error || !data) {
          setPlannerError(error?.message || 'Could not save this trip to your account.')
          return
        }
        const savedTrip = normalizeTrip({
          ...(data.trip_data && typeof data.trip_data === 'object' ? (data.trip_data as Record<string, unknown>) : {}),
          id: data.id,
          created: data.created_at,
        })
        setTrips(current =>
          editingTripId ? current.map(value => (value.id === savedTrip.id ? savedTrip : value)) : [savedTrip, ...current],
        )
      } else {
        const next = upsertLocalTrip(trips, item)
        setTrips(next)
        writeLocalTrips(next)
      }
      setEditingTripId(null)
      setPlannerOpen(false)
      showNotice(
        `${item.destination} saved${item.itinerary ? ' with its itinerary' : ''}. Budget values are rough estimates, not live quotes.`,
      )
    } finally {
      setSaving(false)
    }
  }

  async function deleteTrip(item: Trip) {
    if (supabase && user) {
      const { error } = await supabase.from('trips').delete().eq('id', item.id).eq('owner_id', user.id)
      if (error) {
        showNotice(`Could not remove trip: ${error.message}`)
        return
      }
      setTrips(current => current.filter(value => value.id !== item.id))
    } else {
      const next = trips.filter(value => value.id !== item.id)
      setTrips(next)
      writeLocalTrips(next)
    }
    if (editingTripId === item.id) {
      setEditingTripId(null)
      setPlannerOpen(false)
      setProposal(null)
    }
  }

  function toggleSaved(name: string) {
    setSaved(current => (current.includes(name) ? current.filter(value => value !== name) : [...current, name]))
  }

  return (
    <>
      <header className="site-header">
        <a className="brand" href="#home" aria-label="TripMate AI home">
          <span className="brand-icon">
            <Compass size={19} />
          </span>
          <span>
            tripmate<span className="brand-ai">.ai</span>
          </span>
        </a>
        <button className="mobile-menu" onClick={() => setMenuOpen(!menuOpen)} aria-label="Toggle navigation">
          {menuOpen ? <X /> : <Menu />}
        </button>
        <nav className={menuOpen ? 'nav-links nav-open' : 'nav-links'}>
          <a href="#discover" onClick={() => setMenuOpen(false)}>
            Discover
          </a>
          <a href="#how" onClick={() => setMenuOpen(false)}>
            How it works
          </a>
          <a href="#saved" onClick={() => setMenuOpen(false)}>
            My trips
            {trips.length > 0 && <span className="nav-count">{trips.length}</span>}
          </a>
          <button className="account-button" onClick={() => setApiOpen(true)} aria-label="Open API settings">
            <KeyRound size={15} /> API
            {(aiSettings.geminiKey || aiSettings.groqKey) && <span className="api-status-dot" aria-label={aiSettingsSummary(aiSettings)} />}
          </button>
          <button className="account-button" onClick={() => setAuthOpen(true)}>
            <UserRound size={15} /> {user ? user.email?.split('@')[0] : 'Sign in'}
          </button>
          <button className="button button-dark nav-cta" onClick={() => startNewTrip()}>
            Plan a trip <ArrowRight size={15} />
          </button>
        </nav>
      </header>

      <main id="home">
        <section className="hero">
          <div className="hero-image" role="img" aria-label="Mountain lake in the Indian Himalayas" />
          <div className="hero-shade" />
          <div className="hero-content">
            <span className="eyebrow hero-eyebrow">
              <Sparkles size={14} /> YOUR JOURNEY, THOUGHTFULLY PLANNED
            </span>
            <h1>
              Go somewhere
              <br />
              <em>that moves you.</em>
            </h1>
            <p>
              Your journey. Your budget. Your AI travel companion.
              <br className="desktop-break" /> Find your next somewhere and make every day count.
            </p>
            <div className="hero-actions">
              <button className="button button-lime" onClick={() => startNewTrip()}>
                Start planning <ArrowUpRight size={17} />
              </button>
              <a className="text-link light-link" href="#discover">
                Explore destinations <ArrowDown size={15} />
              </a>
            </div>
            <div className="hero-note">
              <span className="note-avatars">
                <i>R</i>
                <i>A</i>
                <i>M</i>
              </span>
              <span>
                <strong>Made for the way you travel</strong>
                <small>Solo days to big family getaways</small>
              </span>
            </div>
          </div>
          <div className="hero-coordinates">
            <span>32°14' N</span>
            <span className="coord-line" />
            <span>77°11' E</span>
          </div>
          <div className="hero-caption">
            <span className="caption-dot" /> THE HIMALAYAS, INDIA
          </div>
        </section>

        <section className="search-wrap" aria-label="Search destinations">
          <form
            className="search-bar"
            onSubmit={event => {
              event.preventDefault()
              document.getElementById('discover')?.scrollIntoView({ behavior: 'smooth' })
            }}
          >
            <label className="search-field">
              <MapPinIcon />
              <span>
                <small>WHERE TO?</small>
                <input value={query} onChange={event => setQuery(event.target.value)} placeholder="Find your somewhere" aria-label="Destination" />
              </span>
            </label>
            <div className="search-divider" />
            <div className="search-hint">
              <CalendarDays size={18} />
              <span>
                <small>WHENEVER YOU'RE READY</small>
                <strong>Dates are flexible</strong>
              </span>
            </div>
            <button className="search-submit" aria-label="Search destinations">
              <Search size={20} />
            </button>
          </form>
        </section>

        <section className="intro section-shell">
          <div className="section-kicker">
            <span>01</span>
            <span className="kicker-rule" /> A LITTLE INSPIRATION
          </div>
          <div className="intro-row">
            <div>
              <h2>
                There's a place
                <br />
                with <em>your name on it.</em>
              </h2>
            </div>
            <p>
              Big mountain mornings or one more hour by the sea. Start with a feeling, and we'll help you figure out the
              rest.
            </p>
          </div>
        </section>

        <DestinationExplorer
          curated={curated}
          query={query}
          onQueryChange={setQuery}
          saved={saved}
          onToggleSaved={toggleSaved}
          onPlan={(destination, place) => startNewTrip(destination, place)}
          onExplore={(name, place) => setDetail({ name, place })}
          onBook={(name, region) => setBooking({ name, region })}
          onExploreAll={() => setExploreOpen(true)}
                        carousel={true}
              showStateFilter={false}
        />

        {exploreOpen && (
          <div className="places-portal" role="dialog" aria-modal="true" aria-label="All places">
            <div className="places-portal-header">
              <h2>All places</h2>
              <button type="button" className="button button-ghost" onClick={() => setExploreOpen(false)}>
                Close
              </button>
            </div>
            <DestinationExplorer
              curated={curated}
              query={query}
              onQueryChange={setQuery}
              saved={saved}
              onToggleSaved={toggleSaved}
              onPlan={(destination, place) => {
                startNewTrip(destination, place)
                setExploreOpen(false)
              }}
              onExplore={(name, place) => {
                setDetail({ name, place })
                setExploreOpen(false)
              }}
              onBook={(name, region) => {
                setBooking({ name, region })
                setExploreOpen(false)
              }}
              showSearch={false}
              showStateFilter={true}
              preferenceMode={true}
            />
          </div>
        )}

        <section className="manifesto">
          <div className="manifesto-photo" />
          <div className="manifesto-copy">
            <span className="eyebrow">LESS SCROLLING, MORE GOING</span>
            <h2>
              The best trips
              <br />
              feel like <em>yours.</em>
            </h2>
            <p>
              Tell us what you love, what you can spend, and how much time you have. Get a thoughtful starting plan you
              can make your own.
            </p>
            <button className="button button-lime" onClick={() => startNewTrip()}>
              Meet your travel companion <ArrowRight size={16} />
            </button>
            <span className="manifesto-index">A BETTER WAY TO GET THERE · 2026</span>
          </div>
        </section>

        <section id="how" className="how section-shell">
          <div className="section-kicker">
            <span>02</span>
            <span className="kicker-rule" /> THE SIMPLE PART
          </div>
          <div className="how-grid">
            <div className="how-title">
              <h2>
                Less planning.
                <br />
                <em>More being there.</em>
              </h2>
              <p>From first idea to final chai stop, your trip starts with a few little details.</p>
            </div>
            {[
              { n: '01', icon: <Sparkles />, title: 'Tell us what you love', text: 'A place, a feeling, a budget. Start wherever you are.' },
              { n: '02', icon: <Wallet />, title: 'Get a thoughtful plan', text: 'A day-by-day outline and a rough estimate that shows its assumptions.' },
              { n: '03', icon: <Globe2 />, title: 'Make it your own', text: 'Keep what fits. Edit what doesn’t. The trip is yours.' },
            ].map(item => (
              <article className="step" key={item.n}>
                <span className="step-num">{item.n}</span>
                <div className="step-icon">{item.icon}</div>
                <h3>{item.title}</h3>
                <p>{item.text}</p>
              </article>
            ))}
          </div>
        </section>

        <section id="saved" className="saved section-shell">
          <div className="section-heading">
            <div>
              <span className="eyebrow">KEPT CLOSE</span>
              <h2>
                Your trips, <em>your way.</em>
              </h2>
            </div>
            <button className="button button-outline" onClick={() => startNewTrip()}>
              <Plus size={16} /> Plan a trip
            </button>
          </div>
          {trips.length ? (
            <div className="saved-list">
              {trips.map(item => (
                <article className="saved-trip" key={item.id}>
                  <div className="saved-trip-icon">
                    <Plane size={19} />
                  </div>
                  <div className="saved-trip-main">
                    <strong>
                      {item.from || 'Your starting point'} <ArrowRight size={13} /> {item.destination}
                    </strong>
                    <span>
                      {item.start || 'Dates flexible'} {item.end ? `— ${item.end}` : ''} · {item.travellers} travellers ·{' '}
                      {item.style} style
                    </span>
                    {item.itinerary && (
                      <small className="trip-itinerary-badge">
                        {item.itinerary.days.length} days of AI suggestions saved
                      </small>
                    )}
                  </div>
                  <div className="saved-trip-budget">
                    <small>YOUR BUDGET</small>
                    <strong>{formatMoney(item.budget, item.currency)}</strong>
                  </div>
                  <button className="delete-trip" title="Open trip" aria-label={`Open ${item.destination}`} onClick={() => openTrip(item)}>
                    <Pencil size={15} />
                  </button>
                  <button
                    className="delete-trip"
                    title="Remove trip"
                    aria-label={`Remove ${item.destination}`}
                    onClick={() => void deleteTrip(item)}
                  >
                    <X size={17} />
                  </button>
                </article>
              ))}
            </div>
          ) : (
            <div className="saved-empty">
              <span className="empty-icon">
                <Compass size={22} />
              </span>
              <div>
                <strong>Your next story starts here.</strong>
                <p>Plans you save will find a home on this page.</p>
              </div>
              <button className="text-link" onClick={() => startNewTrip()}>
                Start a plan <ArrowRight size={15} />
              </button>
            </div>
          )}
        </section>

        <section className="closing">
          <div className="closing-top">
            <span>
              YOUR JOURNEY. YOUR BUDGET.
              <br />
              YOUR AI TRAVEL COMPANION.
            </span>
            <span>BUILT FOR THE WAY YOU GO.</span>
          </div>
          <h2>
            Out there is
            <br />
            <em>calling.</em>
          </h2>
          <button className="button button-lime" onClick={() => startNewTrip()}>
            Let’s plan something <ArrowUpRight size={16} />
          </button>
          <div className="closing-stamp">
            <Compass size={35} />
            <span>
              TRIPMATE
              <br />
              AI · INDIA
            </span>
          </div>
        </section>
      </main>

      <footer className="footer">
        <a className="brand" href="#home">
          <span className="brand-icon">
            <Compass size={18} />
          </span>
          <span>
            tripmate<span className="brand-ai">.ai</span>
          </span>
        </a>
        <span className="footer-tag">Your journey. Your budget. Your AI travel companion.</span>
        <div className="footer-links">
          <a href="#discover">Discover</a>
          <a href="#how">How it works</a>
          <a href="#saved">My trips</a>
        </div>
        <span className="footer-copy">© 2026 TRIPMATE AI</span>
      </footer>

      {notice && (
        <div className="toast" role="status">
          <Check size={18} />
          {notice}
          <button onClick={() => setNotice('')} aria-label="Dismiss">
            <X size={15} />
          </button>
        </div>
      )}
      {authOpen && <AuthPanel user={user} onClose={() => setAuthOpen(false)} />}
      {booking && (
        <BookingModal name={booking.name} region={booking.region} trip={trip} onClose={() => setBooking(null)} />
      )}
      {detail && (
        <DestinationDetailModal
          name={detail.name}
          place={detail.place}
          startDate={trip.start}
          endDate={trip.end}
          travellers={trip.travellers}
          onClose={() => setDetail(null)}
          onPlan={() => {
            startNewTrip(detail.name, detail.place)
            setDetail(null)
          }}
        />
      )}
      {plannerOpen && (
        <PlannerModal
          trip={trip}
          onTripChange={updateTrip}
          estimate={invalidEstimateInput ? null : estimate}
          estimateDays={days}
          estimateLoading={estimateLoading}
          estimateError={
            invalidEstimateInput
              ? 'Enter a whole number of travellers from 1 to 30 and a budget above 0 to see an estimate.'
              : estimateError
          }
          onRetryEstimate={() => setEstimateAttempt(value => value + 1)}
          plannerLoading={plannerLoading}
          plannerError={plannerError}
          onGenerate={() => void generateItinerary()}
          proposal={proposal}
          onProposalChange={setProposal}
          onRegenerateDay={day => void generateItinerary(day)}
          regeneratingDay={regeneratingDay}
          dayErrors={dayErrors}
          onSave={() => void saveTrip()}
          saving={saving}
          onClose={() => setPlannerOpen(false)}
        />
      )}
      {apiOpen && (
        <ApiSettingsPanel
          initial={aiSettings}
          onClose={() => setApiOpen(false)}
          onSave={saved => {
            setAiSettings(saved)
            writeAiSettings(saved)
          }}
          onClear={() => {
            const empty = clearAiSettings()
            setAiSettings(empty)
            return empty
          }}
        />
      )}
    </>
  )
}

function MapPinIcon() {
  return <MapPin size={19} />
}

export default App
