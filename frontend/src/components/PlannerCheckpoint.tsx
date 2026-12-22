import { useEffect, useState } from 'react'
import { Save } from 'lucide-react'
import { apiJson } from '../lib/api'
import type { TripDraft } from '../types/travel'

type CheckpointResponse = {
  storage: string
  checkpoint: {
    thread_id: string
    state: TripDraft
    updated_at: string
  }
}

export default function PlannerCheckpoint({
  trip,
  onRestore,
}: {
  trip: TripDraft
  onRestore: (trip: TripDraft) => void
}) {
  const [threadId, setThreadId] = useState('')
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    const stored = window.localStorage.getItem('tripmate.threadId')
    if (stored) setThreadId(stored)
  }, [])

  async function save() {
    const id = threadId.trim() || crypto.randomUUID()
    setError('')
    setStatus('')
    try {
      const data = await apiJson<CheckpointResponse>('/api/planner/checkpoints', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ thread_id: id, state: trip }),
      })
      setThreadId(data.checkpoint.thread_id)
      window.localStorage.setItem('tripmate.threadId', data.checkpoint.thread_id)
      setStatus('Session saved.')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not save session.')
    }
  }

  async function restore() {
    if (!threadId.trim()) return
    setError('')
    setStatus('')
    try {
      const data = await apiJson<CheckpointResponse>(`/api/planner/checkpoints/${encodeURIComponent(threadId.trim())}`)
      onRestore(data.checkpoint.state)
      window.localStorage.setItem('tripmate.threadId', data.checkpoint.thread_id)
      setStatus('Session restored.')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not restore session.')
    }
  }

  return (
    <section className="trip-map-section" aria-labelledby="planner-checkpoint-heading">
      <header>
        <span><Save size={16} /></span>
        <div>
          <p>SESSION</p>
          <h3 id="planner-checkpoint-heading">Save or restore this plan</h3>
        </div>
      </header>
      <p>Session data is stored in PostgreSQL when DATABASE_URL is set.</p>
      <label>
        Session ID
        <input value={threadId} onChange={event => setThreadId(event.target.value)} aria-label="Session ID" />
      </label>
      <div className="form-row">
        <button className="button button-dark" type="button" onClick={save}>Save session</button>
        <button className="button" type="button" onClick={restore} disabled={!threadId.trim()}>Restore session</button>
      </div>
      {status && <p>{status}</p>}
      {error && <p className="planner-alert" role="alert">{error}</p>}
    </section>
  )
}