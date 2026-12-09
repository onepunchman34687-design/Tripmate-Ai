import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import BudgetEstimateCard from './BudgetEstimateCard'
import { estimateFixture } from '../test/fixtures'

const baseProps = {
  loading: false,
  error: '',
  onRetry: vi.fn(),
  currency: 'INR' as const,
  days: 3,
  travellers: 2,
}

describe('BudgetEstimateCard', () => {
  it('labels the total as a rounded rough estimate', () => {
    render(<BudgetEstimateCard {...baseProps} estimate={estimateFixture()} />)
    expect(screen.getByLabelText('Rough planning estimate')).toBeTruthy()
    const text = document.body.textContent ?? ''
    expect(text).toContain('about ₹18,000')
    expect(text).toContain('nearest ₹500')
    expect(text).toContain('Not a live quote')
  })

  it('lists the assumptions that drive the estimate', () => {
    render(<BudgetEstimateCard {...baseProps} estimate={estimateFixture()} />)
    fireEvent.click(screen.getByText('Assumptions used for this estimate'))
    const text = document.body.textContent ?? ''
    expect(text).toContain('Trip length')
    expect(text).toContain('3 days')
    expect(text).toContain('Travellers')
    expect(text).toContain('Balanced')
    expect(text).toContain('No provider price')
  })

  it('explains an over-budget result with its drivers', () => {
    const estimate = estimateFixture({
      total: 45000,
      within_budget: false,
      over_budget: {
        shortfall: 15000,
        percent_over: 50,
        summary: 'The rough estimate is 15000 INR above the stated budget. The largest drivers come from trip length (10 days), travellers (4), and the Comfort style factor.',
        drivers: [
          { label: 'Accommodation', amount: 18000, reason: 'per trip day (one room), for 10 day(s), one room.' },
          { label: 'Food', amount: 12000, reason: 'per traveller per day, for 4 traveller(s) over 10 day(s).' },
        ],
      },
      optimization: ['Choose a budget travel style to reduce the planning estimate.'],
    })
    render(<BudgetEstimateCard {...baseProps} estimate={estimate} />)
    expect(screen.getByText(/above your budget/)).toBeTruthy()
    const text = document.body.textContent ?? ''
    expect(text).toContain('10 days')
    expect(text).toContain('Comfort')
    expect(text).toContain('Accommodation')
    expect(text).toContain('Choose a budget travel style')
  })

  it('shows an estimate error with retry', () => {
    const onRetry = vi.fn()
    render(<BudgetEstimateCard {...baseProps} estimate={null} error="The budget service is unavailable." onRetry={onRetry} />)
    expect(screen.getByRole('alert').textContent).toContain('budget service is unavailable')
    fireEvent.click(screen.getByRole('button', { name: 'Retry estimate' }))
    expect(onRetry).toHaveBeenCalledTimes(1)
  })
})
