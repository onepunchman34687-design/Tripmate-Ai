export type AiSettings = {
  groqKey: string
}

export const AI_SETTINGS_STORAGE_KEY = 'tripmate.ai-settings.v2'
export const MAX_API_KEY_LENGTH = 500

export const DEFAULT_AI_SETTINGS: AiSettings = {
  groqKey: '',
}

function cleanKey(value: unknown): string {
  return typeof value === 'string' ? value.trim().slice(0, MAX_API_KEY_LENGTH) : ''
}

export function normalizeAiSettings(raw: unknown): AiSettings {
  const value = (raw ?? {}) as Record<string, unknown>
  return {
    groqKey: cleanKey(value.groqKey ?? value.groq_key),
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

/** Send a key only when present. Empty means: use the server key. */
export function aiRequestHeaders(settings: AiSettings): Record<string, string> {
  const key = settings.groqKey.trim()
  return key ? { 'X-Groq-Api-Key': key } : {}
}

export function aiSettingsSummary(settings: AiSettings): string {
  return settings.groqKey.trim()
    ? 'Groq key saved in this browser.'
    : 'No key in this browser. The server key is used if one is set.'
}
