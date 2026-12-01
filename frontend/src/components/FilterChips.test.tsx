import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { FilterChips, filterChips } from './FilterChips'

const label = (id: string) => id[0].toUpperCase() + id.slice(1)

test('the wording of each chip', () => {
  expect(filterChips({ stage: ['won'] }, label)).toEqual([{ key: 'stage', label: 'Stage: Won' }])
  expect(filterChips({ stage: ['won', 'lost'] }, label)[0].label).toBe('Stage: Won, Lost')
  expect(filterChips({ close_from: ['2026-10-01'], close_to: ['2026-10-31'] }, label)[0].label).toBe(
    'Close date: Oct 1 to Oct 31, 2026',
  )
  expect(filterChips({ close_from: ['2026-10-01'] }, label)[0].label).toBe('Close date: from Oct 1, 2026')
  expect(filterChips({ close_to: ['2026-10-31'] }, label)[0].label).toBe('Close date: to Oct 31, 2026')
  expect(filterChips({ reached: ['proposal'] }, label)[0].label).toBe('Reached Proposal, past 12 months')
  expect(filterChips({ stopped_at: ['proposal'] }, label)[0].label).toBe('Stopped at Proposal, past 12 months')
  expect(filterChips({}, label)).toEqual([])
})

test('removing one chip, and Clear filters', async () => {
  const onRemove = vi.fn()
  const onClear = vi.fn()
  render(
    <FilterChips
      filters={{ stage: ['won'], close_from: ['2026-10-01'], close_to: ['2026-10-31'] }}
      stageLabel={label}
      onRemove={onRemove}
      onClear={onClear}
    />,
  )

  await userEvent.click(screen.getByRole('button', { name: /Remove filter Close date/ }))
  expect(onRemove).toHaveBeenCalledWith(['close_from', 'close_to'])
  await userEvent.click(screen.getByRole('button', { name: 'Remove filter Stage: Won' }))
  expect(onRemove).toHaveBeenLastCalledWith(['stage'])
  await userEvent.click(screen.getByRole('button', { name: 'Clear filters' }))
  expect(onClear).toHaveBeenCalled()
})

test('nothing shows with no filters', () => {
  const { container } = render(
    <FilterChips filters={{}} stageLabel={label} onRemove={() => {}} onClear={() => {}} />,
  )
  expect(container).toBeEmptyDOMElement()
})
