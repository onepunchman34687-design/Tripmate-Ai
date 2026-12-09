import { afterEach } from 'vitest'
import { cleanup } from '@testing-library/react'
import { clearDestinationCache } from '../lib/destinationSearch'

afterEach(() => {
  cleanup()
  clearDestinationCache()
  localStorage.clear()
})
