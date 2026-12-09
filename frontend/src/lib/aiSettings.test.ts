import { describe, expect, it } from 'vitest'
import {
  aiRequestHeaders,
  aiSettingsSummary,
  clearAiSettings,
  normalizeAiSettings,
  readAiSettings,
  writeAiSettings,
} from './aiSettings'

describe('aiSettings', () => {
  it('normalizes unknown values safely', () => {
    expect(normalizeAiSettings(null)).toEqual({ geminiKey: '', groqKey: '', provider: 'auto' })
    expect(normalizeAiSettings({ gemini_key: '  g-key  ', groqKey: 'r-key', ai_provider: 'groq' })).toEqual({
      geminiKey: 'g-key',
      groqKey: 'r-key',
      provider: 'groq',
    })
    expect(normalizeAiSettings({ provider: 'unknown' }).provider).toBe('auto')
  })

  it('sends only the key for the chosen service', () => {
    const both = { geminiKey: 'g', groqKey: 'r', provider: 'auto' as const }
    expect(aiRequestHeaders(both)).toEqual({ 'X-Gemini-Api-Key': 'g', 'X-Groq-Api-Key': 'r' })
    expect(aiRequestHeaders({ ...both, provider: 'gemini' })).toEqual({ 'X-Gemini-Api-Key': 'g' })
    expect(aiRequestHeaders({ ...both, provider: 'groq' })).toEqual({ 'X-Groq-Api-Key': 'r' })
    expect(aiRequestHeaders({ geminiKey: '', groqKey: '', provider: 'auto' })).toEqual({})
  })

  it('sends no header for an empty key, so the server key is used', () => {
    expect(aiRequestHeaders({ geminiKey: '', groqKey: 'r', provider: 'auto' })).toEqual({ 'X-Groq-Api-Key': 'r' })
    expect(aiRequestHeaders({ geminiKey: 'g', groqKey: '', provider: 'auto' })).toEqual({ 'X-Gemini-Api-Key': 'g' })
    expect(aiRequestHeaders({ geminiKey: '  ', groqKey: '', provider: 'gemini' })).toEqual({})
    expect(aiRequestHeaders({ geminiKey: '', groqKey: '  ', provider: 'groq' })).toEqual({})
  })

  it('writes, reads, and clears settings', () => {
    const saved = writeAiSettings({ geminiKey: ' g ', groqKey: 'r', provider: 'gemini' })
    expect(saved).toEqual({ geminiKey: 'g', groqKey: 'r', provider: 'gemini' })
    expect(readAiSettings()).toEqual(saved)
    expect(aiSettingsSummary(saved)).toContain('Gemini key saved')
    expect(clearAiSettings()).toEqual({ geminiKey: '', groqKey: '', provider: 'auto' })
    expect(readAiSettings()).toEqual({ geminiKey: '', groqKey: '', provider: 'auto' })
  })
})
