import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import DestinationExplorer from './DestinationExplorer'
import type { CuratedPlace } from './DestinationExplorer'

const places: CuratedPlace[] = [
  { name: 'Alpha', region: 'Goa, India', state: 'Goa', type: 'Beach', image: 'a.jpg', days: '2 days', nearby: ['Baga'] },
  { name: 'Beta', region: 'Kerala, India', state: 'Kerala', type: 'Hills', image: 'b.jpg', days: '3 days', nearby: ['Munnar'] },
  { name: 'Gamma', region: 'Goa, India', state: 'Goa', type: 'City', image: 'c.jpg', days: '1 day', nearby: [] },
  { name: 'Delta', region: 'Kerala, India', state: 'Kerala', type: 'Nature', image: 'd.jpg', days: '2 days', nearby: [] },
  { name: 'Epsilon', region: 'Goa, India', state: 'Goa', type: 'Coast', image: 'e.jpg', days: '2 days', nearby: [] },
  { name: 'Zeta', region: 'Rajasthan, India', state: 'Rajasthan', type: 'Desert', image: 'f.jpg', days: '2 days', nearby: [] },
]

function renderExplorer(overrides: Partial<Parameters<typeof DestinationExplorer>[0]> = {}) {
  const props = {
    curated: places,
    query: '',
    onQueryChange: vi.fn(),
    saved: [],
    onToggleSaved: vi.fn(),
    onPlan: vi.fn(),
    onExplore: vi.fn(),
    onBook: vi.fn(),
    ...overrides,
  }
  render(<DestinationExplorer {...props} />)
  return props
}

describe('DestinationExplorer carousel', () => {
  it('shows the first page indicator on the main page', () => {
    renderExplorer({ carousel: true })
    expect(screen.getByText('1 / 2')).toBeTruthy()
  })

  it('slides to the next page and updates the indicator', () => {
    renderExplorer({ carousel: true })
    fireEvent.click(screen.getByRole('button', { name: /Next/i }))
    expect(screen.getByText('2 / 2')).toBeTruthy()
  })

  it('does not go past the last page', () => {
    renderExplorer({ carousel: true })
    fireEvent.click(screen.getByRole('button', { name: /Next/i }))
    const next = screen.getByRole('button', { name: /Next/i })
    expect(next.hasAttribute('disabled')).toBe(true)
  })
})

describe('DestinationExplorer portal state filter', () => {
  it('filters places by state in the portal', () => {
    renderExplorer({ showStateFilter: true })
    const select = screen.getByLabelText('Filter by state') as HTMLSelectElement
    fireEvent.change(select, { target: { value: 'Goa' } })
    expect(screen.getByText('Alpha')).toBeTruthy()
    expect(screen.getByText('Gamma')).toBeTruthy()
    expect(screen.getByText('Epsilon')).toBeTruthy()
    expect(screen.queryByText('Beta')).toBeNull()
    expect(screen.queryByText('Delta')).toBeNull()
  })

  it('shows all places when state is all', () => {
    renderExplorer({ showStateFilter: true })
    expect(screen.getAllByText(/Book the trip/).length).toBe(places.length)
  })
})

describe('DestinationExplorer preferences', () => {
  it('renders preference chips in preference mode', () => {
    renderExplorer({ preferenceMode: true, showStateFilter: true })
    expect(screen.getByRole('button', { name: 'Wildlife' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Mountain & Snow' })).toBeTruthy()
  })

  it('toggles a preference category', () => {
    renderExplorer({ preferenceMode: true, showStateFilter: true })
    const before = screen.getAllByText(/Book the trip/).length
    fireEvent.click(screen.getByRole('button', { name: 'Wildlife' }))
    const after = screen.getAllByText(/Book the trip/).length
    expect(after).toBeLessThan(before)
  })

  it('shows only places in the selected preference category', () => {
    renderExplorer({ preferenceMode: true, showStateFilter: true })
    fireEvent.click(screen.getByRole('button', { name: 'Wildlife' }))
    expect(screen.getByRole('button', { name: 'Wildlife' }).getAttribute('aria-pressed')).toBe('true')
    expect(screen.getByText('Jim Corbett National Park')).toBeTruthy()
    expect(screen.queryByText('Valley of Flowers')).toBeNull()
    expect(screen.queryByText('Taj Mahal')).toBeNull()
  })

  it('shows all preference places again when the active preference is clicked', () => {
    renderExplorer({ preferenceMode: true, showStateFilter: true })
    fireEvent.click(screen.getByRole('button', { name: 'Wildlife' }))
    expect(screen.queryByText('Valley of Flowers')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Wildlife' }))
    expect(screen.getByText('Valley of Flowers')).toBeTruthy()
  })
})

describe('DestinationExplorer state trip entry', () => {
  it('shows Start state trip near Explore all places and calls onStateTrip', () => {
    const props = renderExplorer({ onExploreAll: vi.fn(), onStateTrip: vi.fn() })
    expect(screen.getByRole('button', { name: /Explore all places/ })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Start state trip' }))
    expect(props.onStateTrip).toHaveBeenCalled()
  })
})

describe('DestinationExplorer place facts and booking', () => {
  it('shows at least three fact lines when a place is clicked', () => {
    renderExplorer()
    fireEvent.click(screen.getByText('Alpha'))
    const facts = screen.getByLabelText('Facts about Alpha')
    expect(facts.querySelectorAll('li').length).toBeGreaterThanOrEqual(3)
    expect(facts.textContent).toContain('Alpha')
  })

  it('offers Book the trip on each place and opens the booking path', () => {
    const props = renderExplorer()
    const bookButtons = screen.getAllByRole('button', { name: 'Book the trip' })
    expect(bookButtons.length).toBe(places.length)
    fireEvent.click(bookButtons[0])
    expect(props.onBook).toHaveBeenCalledWith('Alpha', 'Goa, India')
    expect(props.onPlan).not.toHaveBeenCalled()
  })

  it('does not show a duplicate plan arrow on the card', () => {
    renderExplorer()
    expect(screen.queryByRole('button', { name: /Plan trip to/ })).toBeNull()
  })
})
