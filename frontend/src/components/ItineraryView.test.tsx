import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import ItineraryView from './ItineraryView'
import { proposalFixture } from '../test/fixtures'
import type { ItineraryProposal } from '../types/travel'

function setup(overrides: Partial<Parameters<typeof ItineraryView>[0]> = {}) {
  const props = {
    proposal: proposalFixture(),
    onChange: vi.fn(),
    onRegenerateDay: vi.fn(),
    regeneratingDay: null,
    dayErrors: {},
    busy: false,
    ...overrides,
  }
  render(<ItineraryView {...props} />)
  return props
}

describe('ItineraryView', () => {
  it('labels activities as suggestions and asks the user to verify details', () => {
    setup()
    const banner = screen.getByRole('note').textContent ?? ''
    expect(banner).toContain('AI suggestions, not verified travel facts')
    expect(banner).toContain('Verify opening hours, local conditions, transport, entry requirements')
    expect(screen.getByText(/Before you travel/).textContent).toContain('safety guidance')
    expect(screen.getAllByText(/AI suggestion/).length).toBeGreaterThan(0)
  })

  it('saves an edited activity without regenerating the plan', () => {
    const onChange = vi.fn()
    const onRegenerateDay = vi.fn()
    setup({ onChange, onRegenerateDay })
    fireEvent.click(screen.getByRole('button', { name: 'Edit Beach walk' }))
    const title = screen.getByLabelText('Activity title')
    fireEvent.change(title, { target: { value: 'Sunrise beach walk' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }))

    expect(onChange).toHaveBeenCalledTimes(1)
    const updated = onChange.mock.calls[0][0] as ItineraryProposal
    expect(updated.days[0].activities[0].title).toBe('Sunrise beach walk')
    expect(onRegenerateDay).not.toHaveBeenCalled()
  })

  it('validates an edited activity before saving', () => {
    const onChange = vi.fn()
    setup({ onChange })
    fireEvent.click(screen.getByRole('button', { name: 'Edit Beach walk' }))
    fireEvent.change(screen.getByLabelText('Activity title'), { target: { value: 'x' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }))
    expect(onChange).not.toHaveBeenCalled()
    expect(screen.getByText(/title with 2 to 120 characters/)).toBeTruthy()
  })

  it('regenerates one day on request', () => {
    const props = setup()
    fireEvent.click(screen.getByRole('button', { name: 'Regenerate day 2' }))
    expect(props.onRegenerateDay).toHaveBeenCalledWith(2)
  })

  it('shows a per-day failure and keeps the rest of the plan visible', () => {
    setup({ dayErrors: { 1: 'Provider returned invalid data.' } })
    const alert = screen.getByRole('alert')
    expect(alert.textContent).toContain('Provider returned invalid data.')
    expect((screen.getByLabelText('Title for day 1') as HTMLInputElement).value).toBe('Coast and old town')
    expect(screen.getByRole('button', { name: 'Retry day 1' })).toBeTruthy()
  })
})
