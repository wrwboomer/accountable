import { ApiError } from './api'
import { retryLoad } from './queries'

test('a failed load is tried once more', () => {
  expect(retryLoad(0, new ApiError(500, 'Server error'))).toBe(true)
  expect(retryLoad(0, new TypeError('Failed to fetch'))).toBe(true)
  expect(retryLoad(1, new ApiError(500, 'Server error'))).toBe(false)
})

test('a missing record is not tried again', () => {
  expect(retryLoad(0, new ApiError(404, "This deal doesn't exist."))).toBe(false)
})
