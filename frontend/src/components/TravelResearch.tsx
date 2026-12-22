import { useState } from 'react'
import { Search } from 'lucide-react'
import { apiJson } from '../lib/api'
import { aiRequestHeaders, readAiSettings } from '../lib/aiSettings'
import type { TripDraft } from '../types/travel'

type ResearchResult = {
  title?: string
  url?: string
  content?: string
}

type ResearchResponse = {
  query: string
  answer?: string | null
  results: ResearchResult[]
  message: string
  disclaimer: string
}

const SNIPPET_MAX = 110

function shortLine(text: string) {
  const clean = text.replace(/#+/g, ' ').replace(/\s+/g, ' ').trim()
  if (clean.length <= SNIPPET_MAX) return clean
  const cut = clean.slice(0, SNIPPET_MAX)
  const lastSpace = cut.lastIndexOf(' ')
  return `${(lastSpace > 40 ? cut.slice(0, lastSpace) : cut).replace(/[,;:.\-–—]+$/, '')}…`
}

function snippetPoints(text: string, max = 5) {
  return text
    .split(/(?<=[.!?])\s+|\n+/)
    .map(shortLine)
    .filter(point => point.length > 12)
    .slice(0, max)
}

export default function TravelResearch({ trip }: { trip: TripDraft }) {
  const [query, setQuery] = useState(`${trip.destination} hotels attractions travel tips`)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState<ResearchResponse | null>(null)

  async function search() {
    if (!query.trim()) return
    setLoading(true)
    setError('')
    setResult(null)
    try {
      const settings = readAiSettings()
      const data = await apiJson<ResearchResponse>(
        `/api/research/travel?query=${encodeURIComponent(query.trim())}&max_results=5`,
        { headers: aiRequestHeaders(settings) },
        15000,
      )
      setResult(data)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not load travel research.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <section className="trip-map-section" aria-labelledby="travel-research-heading">
      <header>
        <span><Search size={16} /></span>
        <div>
          <p>TRAVEL RESEARCH</p>
          <h3 id="travel-research-heading">Read current travel research</h3>
        </div>
      </header>
      <p>
        Tavily returns web research. TripMate has not checked prices, availability, or booking terms.
      </p>
      <label>
        Research query
        <input value={query} onChange={event => setQuery(event.target.value)} aria-label="Travel research query" />
      </label>
      <button className="button button-dark" type="button" onClick={search} disabled={!query.trim() || loading}>
        {loading ? 'Loading research…' : 'Search research'}
      </button>

      {error && <p className="planner-alert" role="alert">{error}</p>}

      {result && (
        <>
          {result.answer && (
            <ul className="research-points" aria-label="Travel research summary">
              {snippetPoints(result.answer).map((point, index) => (
                <li key={index}>{point}</li>
              ))}
            </ul>
          )}
          {result.results.length === 0 ? (
            <p>No research results found.</p>
          ) : (
            <ul className="state-trip-places" aria-label="Travel research results">
              {result.results.map((item, index) => {
                const title = (item.title || item.url || 'Result').replace(/\s+/g, ' ').trim()
                const snippet = shortLine(snippetPoints(item.content || '', 1)[0] || item.content || '')
                const repeatsTitle = snippet.toLowerCase().startsWith(title.toLowerCase().replace(/…$/, ''))
                return (
                  <li key={`${item.url}-${index}`}>
                    <div className="state-trip-place-body">
                      {item.url ? (
                        <a href={item.url} target="_blank" rel="noreferrer">
                          <strong>{title}</strong>
                        </a>
                      ) : (
                        <strong>{title}</strong>
                      )}
                      {snippet && !repeatsTitle && <small>{snippet}</small>}
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
          <p className="estimate-source">{result.disclaimer}</p>
        </>
      )}
    </section>
  )
}