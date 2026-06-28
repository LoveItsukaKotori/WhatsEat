import { cleanup } from '@testing-library/react'
import { afterEach, vi } from 'vitest'

afterEach(() => {
  cleanup()
  window.localStorage.clear()
  delete window.mealWheel
  vi.restoreAllMocks()
  vi.useRealTimers()
})
