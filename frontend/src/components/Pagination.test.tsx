import { render, screen } from '@testing-library/react'
import { Pagination } from './Pagination'

const summary = (total: number) => {
  render(<Pagination page={1} pageSize={25} total={total} noun="deal" filtered onPage={() => {}} />)
  return screen.getByTestId('table-summary')
}

test('a filtered list of one deal says "1 deal"', () => {
  expect(summary(1)).toHaveTextContent('1–1 of 1 deal matching these filters')
})

test('a filtered list of several deals says "deals"', () => {
  expect(summary(35)).toHaveTextContent('1–25 of 35 deals matching these filters')
})
