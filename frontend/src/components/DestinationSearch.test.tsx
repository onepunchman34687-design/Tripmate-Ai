import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import DestinationSearch from './DestinationSearch'

const place = {
  name: 'Jaipur',
  label: 'Jaipur, Rajasthan, India',
  latitude: 26.91,
  longitude: 75.79,
}

function response(payload: unknown) {
  return { ok: true, status: 200, json: async () => payload } as Response
}

function payload(results: unknown[]) {
  return {
    provider: 'OpenStreetMap Nominatim',
    attribution: '© OpenStreetMap contributors',
    results,
  }
}

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

function setup(overrides: Partial<Parameters<typeof DestinationSearch>[0]> = {}) {
  const props = {
    id: 'destination-search',
    label: 'Heading to',
    value: 'Jaipur',
    placeholder: 'e.g. Jaipur',
    onChange: vi.fn(),
    onSelect: vi.fn(),
    onClear: vi.fn(),
    selected: null,
    ...overrides,
  }
  render(<DestinationSearch {...props} />)
  return props
}

describe('DestinationSearch', () => {
  it('searches after debounce, shows a result and selects its coordinates', async () => {
    const fetchMock = vi.fn(async () => response(payload([place])))
    vi.stubGlobal('fetch', fetchMock)
    const props = setup()

    fireEvent.focus(screen.getByLabelText('Heading to'))
    await act(async () => {
      await vi.advanceTimersByTimeAsync(500)
    })

    const option = screen.getByRole('option')
    expect(option.textContent).toContain('Jaipur')
    fireEvent.click(option)
    expect(props.onSelect).toHaveBeenCalledWith(place)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(String((fetchMock.mock.calls[0] as unknown[])[0])).toContain('/api/destinations/search?q=Jaipur')
  })

  it('shows an empty state when no place matches', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => response(payload([]))))
    setup()

    fireEvent.focus(screen.getByLabelText('Heading to'))
    await act(async () => {
      await vi.advanceTimersByTimeAsync(500)
    })

    expect(screen.getByText(/No matching places/)).toBeTruthy()
  })

  it('shows an error and retries the request', async () => {
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce(response(payload([place])))
    vi.stubGlobal('fetch', fetchMock)
    setup()

    fireEvent.focus(screen.getByLabelText('Heading to'))
    await act(async () => {
      await vi.advanceTimersByTimeAsync(500)
    })
    expect(screen.getByRole('alert').textContent).toContain('Could not reach the TripMate API')

    fireEvent.click(screen.getByRole('button', { name: 'Retry search' }))
    await act(async () => {
      await vi.advanceTimersByTimeAsync(500)
    })

    expect(screen.getByRole('option').textContent).toContain('Jaipur')
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('shows retained coordinates for a selected place', () => {
    setup({ selected: place })
    expect(screen.getByText(/Selected coordinates: 26.910, 75.790/)).toBeTruthy()
  })
})
