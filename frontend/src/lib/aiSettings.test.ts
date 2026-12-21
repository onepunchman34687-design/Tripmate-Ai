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
    expect(normalizeAiSettings(null)).toEqual({ groqKey: '' })
    expect(normalizeAiSettings({ groq_key: '  r-key  ', geminiKey: 'ignored' })).toEqual({ groqKey: 'r-key' })
  })

  it('sends only the Groq header', () => {
    expect(aiRequestHeaders({ groqKey: 'r' })).toEqual({ 'X-Groq-Api-Key': 'r' })
    expect(aiRequestHeaders({ groqKey: '' })).toEqual({})
    expect(aiRequestHeaders({ groqKey: '   ' })).toEqual({})
  })

  it('writes, reads, and clears settings', () => {
    const saved = writeAiSettings({ groqKey: ' r ' })
    expect(saved).toEqual({ groqKey: 'r' })
    expect(readAiSettings()).toEqual(saved)
    expect(aiSettingsSummary(saved)).toContain('Groq key saved')
    expect(clearAiSettings()).toEqual({ groqKey: '' })
    expect(readAiSettings()).toEqual({ groqKey: '' })
  })
})
