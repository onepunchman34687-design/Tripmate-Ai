import { useState } from 'react'
import type { FormEvent } from 'react'
import { Eye, EyeOff, KeyRound, ShieldCheck, X } from 'lucide-react'
import type { AiSettings } from '../lib/aiSettings'
import { MAX_API_KEY_LENGTH } from '../lib/aiSettings'

type Props = {
  initial: AiSettings
  onSave: (settings: AiSettings) => void
  onClear: () => AiSettings
  onClose: () => void
}

export default function ApiSettingsPanel({ initial, onSave, onClear, onClose }: Props) {
  const [groqKey, setGroqKey] = useState(initial.groqKey)
  const [showGroq, setShowGroq] = useState(false)
  const [message, setMessage] = useState('')

  function submit(event: FormEvent) {
    event.preventDefault()
    onSave({ groqKey: groqKey.trim() })
    setMessage('Saved in this browser.')
  }

  function clearKeys() {
    const empty = onClear()
    setGroqKey(empty.groqKey)
    setMessage('Key removed from this browser.')
  }

  return (
    <div
      className="modal-backdrop auth-backdrop"
      role="presentation"
      onMouseDown={event => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <section className="auth-panel api-settings-panel" role="dialog" aria-modal="true" aria-labelledby="api-title">
        <button className="modal-close" onClick={onClose} aria-label="Close API settings">
          <X size={20} />
        </button>
        <span className="eyebrow">
          <KeyRound size={14} /> API SETTINGS
        </span>
        <h2 id="api-title">Your Groq key.</h2>
        <p>This key stays in this browser on this device. We send it to the server only for a plan request. The server does not save it.</p>

        <form onSubmit={submit}>
          <label>
            Groq API key
            <span className="api-key-field">
              <input
                type={showGroq ? 'text' : 'password'}
                value={groqKey}
                onChange={event => setGroqKey(event.target.value.slice(0, MAX_API_KEY_LENGTH))}
                autoComplete="off"
                placeholder="Paste your Groq key"
                aria-label="Groq API key"
              />
              <button
                type="button"
                className="api-visibility"
                onClick={() => setShowGroq(value => !value)}
                aria-label={showGroq ? 'Hide Groq key' : 'Show Groq key'}
              >
                {showGroq ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </span>
          </label>

          <p className="api-privacy">
            <ShieldCheck size={15} aria-hidden="true" />
            <span>Leave the field empty to use the server key, if the server has one. Do not share a key you cannot replace.</span>
          </p>

          <button className="button button-dark" type="submit">
            Save API settings
          </button>
          <button className="auth-switch" type="button" onClick={clearKeys}>
            Remove key from this browser
          </button>
          {message && (
            <p className="auth-message" role="status">
              {message}
            </p>
          )}
        </form>
      </section>
    </div>
  )
}
