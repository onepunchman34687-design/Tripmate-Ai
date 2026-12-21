import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import StateTripModal from './StateTripModal'

describe('StateTripModal', () => {
  it('shows preferences in rows with long names full width and Next disabled until one is chosen', () => {
    render(<StateTripModal onClose={vi.fn()} />)
    const group = screen.getByRole('group', { name: 'Preferences' })
    expect(group.querySelectorAll('button').length).toBeGreaterThan(1)
    expect(screen.getByRole('button', { name: 'Wildlife' }).className).not.toContain('is-wide')
    expect(screen.getByRole('button', { name: 'Mountain & Snow' }).className).not.toContain('is-wide')
    expect(screen.getByRole('button', { name: 'Museums, Science & Unique Attractions' }).className).toContain('is-wide')
    const next = screen.getByRole('button', { name: 'Next' }) as HTMLButtonElement
    expect(next.disabled).toBe(true)
  })

  it('shows Your state trip with the chosen state and preferred places', () => {
    render(<StateTripModal onClose={vi.fn()} onBook={vi.fn()} />)
    fireEvent.click(screen.getByRole('button', { name: 'Wildlife' }))
    fireEvent.change(screen.getByLabelText('State'), { target: { value: 'Uttarakhand' } })
    const next = screen.getByRole('button', { name: 'Next' }) as HTMLButtonElement
    expect(next.disabled).toBe(false)
    fireEvent.click(next)
    expect(screen.getByText('Your state trip!')).toBeTruthy()
    expect(screen.getByText('Uttarakhand')).toBeTruthy()
    const hero = screen.getByRole('img', { name: 'Uttarakhand picture' }) as HTMLElement
    expect(hero.style.backgroundImage).toContain('picsum.photos')
    const list = screen.getByLabelText('Preferred places')
    expect(list.textContent).toContain('Jim Corbett National Park')
    expect(list.textContent).not.toContain('Valley of Flowers')
    const placeImage = screen.getByRole('img', { name: 'Jim Corbett National Park picture' }) as HTMLElement
    expect(placeImage.style.backgroundImage).toContain('picsum.photos')
  })

  it('opens booking from the Book trip button at the top', () => {
    const onBook = vi.fn()
    render(<StateTripModal onClose={vi.fn()} onBook={onBook} />)
    expect(screen.queryByRole('button', { name: 'Book trip!' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Wildlife' }))
    fireEvent.change(screen.getByLabelText('State'), { target: { value: 'Uttarakhand' } })
    fireEvent.click(screen.getByRole('button', { name: 'Next' }))
    fireEvent.click(screen.getByRole('button', { name: 'Book trip!' }))
    expect(onBook).toHaveBeenCalledWith('Uttarakhand', 'Uttarakhand, India')
  })
})
