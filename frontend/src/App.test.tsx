import { render, screen } from '@testing-library/react'
import { App } from './App'

test('shows the date the backend gives as today', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue({ json: () => Promise.resolve({ today: '2026-11-30' }) }),
  )

  render(<App />)

  expect(await screen.findByText('Today is 2026-11-30')).toBeInTheDocument()
  vi.unstubAllGlobals()
})
