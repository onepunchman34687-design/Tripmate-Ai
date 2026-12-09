import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import ApiSettingsPanel from './ApiSettingsPanel'
import type { AiSettings } from '../lib/aiSettings'

const empty: AiSettings = { geminiKey: '', groqKey: '', provider: 'auto' }

function setup(initial: AiSettings = empty) {
  const props = {
    initial,
    onSave: vi.fn(),
    onClear: vi.fn(() => ({ ...empty })),
    onClose: vi.fn(),
  }
  render(<ApiSettingsPanel {...props} />)
  return props
}

describe('ApiSettingsPanel', () => {
  it('saves separate Gemini and Groq keys with Both choice', () => {
    const props = setup()
    fireEvent.change(screen.getByLabelText('Gemini API key'), { target: { value: 'gemini-test' } })
    fireEvent.change(screen.getByLabelText('Groq API key'), { target: { value: 'groq-test' } })
    fireEvent.click(screen.getByRole('radio', { name: /Both/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Save API settings' }))
    expect(props.onSave).toHaveBeenCalledWith({
      geminiKey: 'gemini-test',
      groqKey: 'groq-test',
      provider: 'auto',
    })
    expect(screen.getByText('Saved in this browser.')).toBeTruthy()
  })

  it('blocks Gemini only when the Gemini key is empty', () => {
    const props = setup({ geminiKey: '', groqKey: 'groq-test', provider: 'auto' })
    fireEvent.click(screen.getByRole('radio', { name: /Gemini only/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Save API settings' }))
    expect(props.onSave).not.toHaveBeenCalled()
    expect(screen.getByText(/Add a Gemini key/)).toBeTruthy()
  })

  it('clears keys from this browser', () => {
    const props = setup({ geminiKey: 'g', groqKey: 'r', provider: 'groq' })
    fireEvent.click(screen.getByRole('button', { name: 'Remove keys from this browser' }))
    expect(props.onClear).toHaveBeenCalledTimes(1)
    expect((screen.getByLabelText('Gemini API key') as HTMLInputElement).value).toBe('')
    expect(screen.getByText('Keys removed from this browser.')).toBeTruthy()
  })

  it('shows and hides a key', () => {
    setup({ geminiKey: 'secret', groqKey: '', provider: 'auto' })
    const input = screen.getByLabelText('Gemini API key') as HTMLInputElement
    expect(input.type).toBe('password')
    fireEvent.click(screen.getByRole('button', { name: 'Show Gemini key' }))
    expect(input.type).toBe('text')
  })
})
