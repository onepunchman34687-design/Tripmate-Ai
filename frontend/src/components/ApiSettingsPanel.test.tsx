import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import ApiSettingsPanel from './ApiSettingsPanel'
import type { AiSettings } from '../lib/aiSettings'

const empty: AiSettings = { groqKey: '', aviationstackKey: '', tavilyKey: '' }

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
  it('saves the Groq key', () => {
    const props = setup()
    fireEvent.change(screen.getByLabelText('Groq API key'), { target: { value: 'groq-test' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save API settings' }))
    expect(props.onSave).toHaveBeenCalledWith({ groqKey: 'groq-test', aviationstackKey: '', tavilyKey: '' })
    expect(screen.getByText('Saved in this browser.')).toBeTruthy()
  })

  it('does not show Gemini or provider choices', () => {
    setup()
    expect(screen.queryByLabelText('Gemini API key')).toBeNull()
    expect(screen.queryByRole('radio')).toBeNull()
  })

  it('clears the key from this browser', () => {
    const props = setup({ groqKey: 'r', aviationstackKey: '', tavilyKey: '' })
    fireEvent.click(screen.getByRole('button', { name: 'Remove key from this browser' }))
    expect(props.onClear).toHaveBeenCalledTimes(1)
    expect((screen.getByLabelText('Groq API key') as HTMLInputElement).value).toBe('')
    expect(screen.getByText('Key removed from this browser.')).toBeTruthy()
  })

  it('shows and hides the key', () => {
    setup({ groqKey: 'secret', aviationstackKey: '', tavilyKey: '' })
    const input = screen.getByLabelText('Groq API key') as HTMLInputElement
    expect(input.type).toBe('password')
    fireEvent.click(screen.getByRole('button', { name: 'Show Groq key' }))
    expect(input.type).toBe('text')
  })
})
