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
    expect(normalizeAiSettings(null)).toEqual({ groqKey: '', aviationstackKey: '', tavilyKey: '' })
    expect(normalizeAiSettings({ groq_key: '  r-key  ', geminiKey: 'ignored' })).toEqual({ groqKey: 'r-key', aviationstackKey: '', tavilyKey: '' })
  })

  it('sends only the Groq header', () => {
    expect(aiRequestHeaders({ groqKey: 'r', aviationstackKey: '', tavilyKey: '' })).toEqual({ 'X-Groq-Api-Key': 'r' })
    expect(aiRequestHeaders({ groqKey: '', aviationstackKey: '', tavilyKey: '' })).toEqual({})
    expect(aiRequestHeaders({ groqKey: '   ', aviationstackKey: '', tavilyKey: '' })).toEqual({})
  })

  it('writes, reads, and clears settings', () => {
    const saved = writeAiSettings({ groqKey: ' r ', aviationstackKey: '', tavilyKey: '' })
    expect(saved).toEqual({ groqKey: 'r', aviationstackKey: '', tavilyKey: '' })
    expect(readAiSettings()).toEqual(saved)
    expect(aiSettingsSummary(saved)).toContain('Groq')
    expect(clearAiSettings()).toEqual({ groqKey: '', aviationstackKey: '', tavilyKey: '' })
    expect(readAiSettings()).toEqual({ groqKey: '', aviationstackKey: '', tavilyKey: '' })
  })
})
