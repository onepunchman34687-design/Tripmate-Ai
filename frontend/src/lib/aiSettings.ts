export type AiProviderChoice = 'auto' | 'gemini' | 'groq'

export type AiSettings = {
  geminiKey: string
  groqKey: string
  provider: AiProviderChoice
}

export const AI_SETTINGS_STORAGE_KEY = 'tripmate.ai-settings.v1'
export const MAX_API_KEY_LENGTH = 500

export const DEFAULT_AI_SETTINGS: AiSettings = {
  geminiKey: '',
  groqKey: '',
  provider: 'auto',
}

function cleanKey(value: unknown): string {
  return typeof value === 'string' ? value.trim().slice(0, MAX_API_KEY_LENGTH) : ''
}

function cleanProvider(value: unknown): AiProviderChoice {
  return value === 'gemini' || value === 'groq' ? value : 'auto'
}

export function normalizeAiSettings(raw: unknown): AiSettings {
  const value = (raw ?? {}) as Record<string, unknown>
  return {
    geminiKey: cleanKey(value.geminiKey ?? value.gemini_key),
    groqKey: cleanKey(value.groqKey ?? value.groq_key),
    provider: cleanProvider(value.provider ?? value.ai_provider),
  }
}

export function readAiSettings(): AiSettings {
  try {
    const raw = localStorage.getItem(AI_SETTINGS_STORAGE_KEY)
    return raw ? normalizeAiSettings(JSON.parse(raw)) : { ...DEFAULT_AI_SETTINGS }
  } catch {
    return { ...DEFAULT_AI_SETTINGS }
  }
}

export function writeAiSettings(settings: AiSettings): AiSettings {
  const next = normalizeAiSettings(settings)
  try {
    localStorage.setItem(AI_SETTINGS_STORAGE_KEY, JSON.stringify(next))
  } catch {
    // Storage can be full or blocked. The panel still works for this visit.
  }
  return next
}

export function clearAiSettings(): AiSettings {
  try {
    localStorage.removeItem(AI_SETTINGS_STORAGE_KEY)
  } catch {
    // Ignore blocked storage. The returned empty settings are what the UI uses.
  }
  return { ...DEFAULT_AI_SETTINGS }
}

/** Send a key only when the chosen mode can use it. Empty means: use the server key. */
export function aiRequestHeaders(settings: AiSettings): Record<string, string> {
  const headers: Record<string, string> = {}
  if (settings.provider !== 'groq' && settings.geminiKey.trim()) {
    headers['X-Gemini-Api-Key'] = settings.geminiKey.trim()
  }
  if (settings.provider !== 'gemini' && settings.groqKey.trim()) {
    headers['X-Groq-Api-Key'] = settings.groqKey.trim()
  }
  return headers
}

export function aiSettingsSummary(settings: AiSettings): string {
  const parts: string[] = []
  if (settings.geminiKey.trim()) parts.push('Gemini key saved in this browser')
  if (settings.groqKey.trim()) parts.push('Groq key saved in this browser')
  if (!parts.length) return 'No key in this browser. The server key is used if one is set.'
  return parts.join('. ') + '.'
}
