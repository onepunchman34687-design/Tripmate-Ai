import { useState } from 'react'
import type { FormEvent } from 'react'
import { Eye, EyeOff, KeyRound, ShieldCheck, X } from 'lucide-react'
import type { AiProviderChoice, AiSettings } from '../lib/aiSettings'
import { MAX_API_KEY_LENGTH } from '../lib/aiSettings'

type Props = {
  initial: AiSettings
  onSave: (settings: AiSettings) => void
  onClear: () => AiSettings
  onClose: () => void
}

const CHOICES: { value: AiProviderChoice; label: string; help: string }[] = [
  { value: 'gemini', label: 'Gemini only', help: 'Use Gemini only.' },
  { value: 'groq', label: 'Groq only', help: 'Use Groq only.' },
  { value: 'auto', label: 'Both', help: 'Try Gemini first. Then try Groq.' },
]

export default function ApiSettingsPanel({ initial, onSave, onClear, onClose }: Props) {
  const [geminiKey, setGeminiKey] = useState(initial.geminiKey)
  const [groqKey, setGroqKey] = useState(initial.groqKey)
  const [provider, setProvider] = useState<AiProviderChoice>(initial.provider)
  const [showGemini, setShowGemini] = useState(false)
  const [showGroq, setShowGroq] = useState(false)
  const [message, setMessage] = useState('')

  function submit(event: FormEvent) {
    event.preventDefault()
    const next: AiSettings = {
      geminiKey: geminiKey.trim(),
      groqKey: groqKey.trim(),
      provider,
    }
    if (provider === 'gemini' && !next.geminiKey) {
      setMessage('Add a Gemini key, or choose Both so the server key can be used.')
      return
    }
    if (provider === 'groq' && !next.groqKey) {
      setMessage('Add a Groq key, or choose Both so the server key can be used.')
      return
    }
    onSave(next)
    setMessage('Saved in this browser.')
  }

  function clearKeys() {
    const empty = onClear()
    setGeminiKey(empty.geminiKey)
    setGroqKey(empty.groqKey)
    setProvider(empty.provider)
    setMessage('Keys removed from this browser.')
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
        <h2 id="api-title">Your AI keys.</h2>
        <p>Each key stays in this browser on this device. We send a key to the server only for a plan request. The server does not save it.</p>

        <form onSubmit={submit}>
          <label>
            Gemini API key
            <span className="api-key-field">
              <input
                type={showGemini ? 'text' : 'password'}
                value={geminiKey}
                onChange={event => setGeminiKey(event.target.value.slice(0, MAX_API_KEY_LENGTH))}
                autoComplete="off"
                placeholder="Paste your Gemini key"
                aria-label="Gemini API key"
              />
              <button
                type="button"
                className="api-visibility"
                onClick={() => setShowGemini(value => !value)}
                aria-label={showGemini ? 'Hide Gemini key' : 'Show Gemini key'}
              >
                {showGemini ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </span>
          </label>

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

          <fieldset className="api-provider-choice">
            <legend>Use for plan requests</legend>
            {CHOICES.map(choice => (
              <label key={choice.value} className={provider === choice.value ? 'api-choice-selected' : ''}>
                <input type="radio" name="ai-provider" value={choice.value} checked={provider === choice.value} onChange={() => setProvider(choice.value)} />
                <span>
                  <strong>{choice.label}</strong>
                  <small>{choice.help}</small>
                </span>
              </label>
            ))}
          </fieldset>

          <p className="api-privacy">
            <ShieldCheck size={15} aria-hidden="true" />
            <span>Leave a field empty to use the server key for that service, if the server has one. Do not share a key you cannot replace.</span>
          </p>

          <button className="button button-dark" type="submit">
            Save API settings
          </button>
          <button className="auth-switch" type="button" onClick={clearKeys}>
            Remove keys from this browser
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
