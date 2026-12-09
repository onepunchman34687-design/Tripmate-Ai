import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import PlannerModal from './PlannerModal'
import { draftFixture, estimateFixture } from '../test/fixtures'
import type { BudgetEstimate, ItineraryProposal, TripDraft } from '../types/travel'

vi.mock('react-leaflet', () => ({
  MapContainer: ({ children }: { children: React.ReactNode }) => <div data-testid="leaflet-map">{children}</div>,
  TileLayer: () => null,
  Marker: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
  Polyline: () => null,
  CircleMarker: () => null,
  Popup: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
  useMap: () => ({ setView: vi.fn(), fitBounds: vi.fn(), getZoom: () => 9 }),
}))

vi.mock('leaflet', () => ({
  default: {
    divIcon: () => ({}),
    latLng: (lat: number, lng: number) => ({ lat, lng }),
    latLngBounds: () => ({ pad: () => ({}) }),
  },
}))

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {})))
})

function setup(overrides: Partial<Parameters<typeof PlannerModal>[0]> = {}) {
  const props = {
    trip: draftFixture({ originCoords: null, destinationCoords: null }) as TripDraft,
    onTripChange: vi.fn(),
    estimate: estimateFixture() as BudgetEstimate | null,
    estimateDays: 3,
    estimateLoading: false,
    estimateError: '',
    onRetryEstimate: vi.fn(),
    plannerLoading: false,
    plannerError: '',
    onGenerate: vi.fn(),
    proposal: null as ItineraryProposal | null,
    onProposalChange: vi.fn(),
    onRegenerateDay: vi.fn(),
    regeneratingDay: null,
    dayErrors: {},
    onSave: vi.fn(),
    saving: false,
    onClose: vi.fn(),
    ...overrides,
  }
  render(<PlannerModal {...props} />)
  return props
}

describe('PlannerModal', () => {
  it('blocks saving and explains which fields are invalid', () => {
    const props = setup({ trip: draftFixture({ from: '', travellers: 99 }) })
    fireEvent.click(screen.getByRole('button', { name: 'Save trip' }))
    expect(props.onSave).not.toHaveBeenCalled()
    const alerts = screen.getAllByRole('alert').map(node => node.textContent ?? '')
    expect(alerts.join(' ')).toContain('Fix the highlighted fields')
    expect(alerts.join(' ')).toContain('travellers from 1 to 30')
  })

  it('calls save for a valid trip', () => {
    const props = setup()
    fireEvent.click(screen.getByRole('button', { name: 'Save trip' }))
    expect(props.onSave).toHaveBeenCalledTimes(1)
  })

  it('blocks generation when the trip is invalid', () => {
    const props = setup({ trip: draftFixture({ destination: '' }) })
    fireEvent.click(screen.getByRole('button', { name: 'Generate itinerary' }))
    expect(props.onGenerate).not.toHaveBeenCalled()
  })

  it('shows the rounded estimate and assumptions', () => {
    setup()
    expect(screen.getByLabelText('Rough planning estimate')).toBeTruthy()
    expect(document.body.textContent).toContain('18,000')
    expect(screen.getByText('Assumptions used for this estimate')).toBeTruthy()
  })

  it('shows an itinerary error and retries without clearing the form', () => {
    const props = setup({ plannerError: 'AI providers could not generate a valid itinerary. Please retry.' })
    expect(screen.getByText(/couldn’t generate your itinerary/)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Retry generation' }))
    expect(props.onGenerate).toHaveBeenCalledTimes(1)
    expect(screen.getByLabelText('Starting from')).toBeTruthy()
    expect((screen.getByLabelText('Starting from') as HTMLInputElement).value).toBe('Pune')
  })

  it('prompts to select a result when a location is typed but not selected', () => {
    setup({ trip: draftFixture({ from: 'Pune', originCoords: null, destinationCoords: null }) })
    expect(screen.getByText('Select both locations to see the route')).toBeTruthy()
    expect(document.body.textContent).toContain('Select a starting point from the search results')
  })

  it('shows the route map when both locations are selected before generation', () => {
    setup({ trip: draftFixture() })
    expect(screen.getByTestId('leaflet-map')).toBeTruthy()
    expect(document.body.textContent).toContain('Pune → Jaipur')
  })

  it('keeps the route map visible after an itinerary generation failure', () => {
    setup({ trip: draftFixture(), plannerError: 'Could not reach the TripMate API. Your trip details are unchanged.' })
    expect(screen.getByTestId('leaflet-map')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Save trip' })).toBeTruthy()
  })
})
