import { useState } from 'react'
import type { FormEvent } from 'react'
import type { User } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import { X } from 'lucide-react'

export default function AuthPanel({ user, onClose }: { user: User | null; onClose: () => void }) {
  const [mode, setMode] = useState<'login' | 'signup'>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!supabase) { setMessage('Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to frontend/.env to enable accounts.'); return }
    setBusy(true); setMessage('')
    try {
      if (mode === 'signup') {
        const { data, error } = await supabase.auth.signUp({ email, password })
        if (error) throw error
        setMessage(data.session ? 'Your account is ready.' : 'Check your email to confirm your account, then sign in.')
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password })
        if (error) throw error
        onClose()
      }
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Authentication failed.') }
    finally { setBusy(false) }
  }
  async function signOut() { if (supabase) await supabase.auth.signOut(); onClose() }
  return <div className="modal-backdrop auth-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) onClose() }}><section className="auth-panel" role="dialog" aria-modal="true" aria-labelledby="auth-title"><button className="modal-close" onClick={onClose} aria-label="Close account"><X size={20} /></button>
    <span className="eyebrow">YOUR TRIPMATE ACCOUNT</span><h2 id="auth-title">{user ? 'Welcome back.' : mode === 'login' ? 'Sign in.' : 'Create your account.'}</h2>
    {user ? <><p>Signed in as <strong>{user.email}</strong>. Your saved trips sync to your account.</p><button className="button button-dark" onClick={signOut}>Sign out</button></> : <form onSubmit={submit}><label>Email<input type="email" required value={email} onChange={event => setEmail(event.target.value)} autoComplete="email" /></label><label>Password<input type="password" required minLength={8} value={password} onChange={event => setPassword(event.target.value)} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} /></label><button className="button button-dark" disabled={busy}>{busy ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Create account'}</button><button className="auth-switch" type="button" onClick={() => setMode(mode === 'login' ? 'signup' : 'login')}>{mode === 'login' ? 'New here? Create an account' : 'Already registered? Sign in'}</button></form>}
    {!supabase && !user && <p className="auth-hint">Cloud accounts are not configured. Local trip saving is still available.</p>}{message && <p className="auth-message" role="status">{message}</p>}
  </section></div>
}
