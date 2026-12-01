import { act, fireEvent, render, screen } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { SearchBox } from '@/components/DataTable'
import { useTableState } from '@/lib/tableState'

const CONFIG = { defaultSort: 'name', filterKeys: [] as string[] }

function Page() {
  const [state, update] = useTableState(CONFIG)
  return <SearchBox value={state.q} placeholder="Search" onSearch={(q) => update({ q })} />
}

/** Longer than the box's 250 ms pause, so the search runs and lands in the address. */
const pause = () => act(() => new Promise((resolve) => setTimeout(resolve, 400)))

function renderPage(path = '/') {
  const router = createMemoryRouter([{ path: '/', element: <Page /> }], { initialEntries: [path] })
  render(<RouterProvider router={router} />)
  return { router, box: screen.getByPlaceholderText('Search') as HTMLInputElement }
}

test('a pause after a space keeps the space, so a search of several words works', async () => {
  const { router, box } = renderPage()
  fireEvent.change(box, { target: { value: 'Bramblewood ' } })
  await pause()
  expect(box.value).toBe('Bramblewood ')
  expect(new URLSearchParams(router.state.location.search).get('q')).toBe('Bramblewood')

  fireEvent.change(box, { target: { value: `${box.value}Air` } })
  await pause()
  expect(box.value).toBe('Bramblewood Air')
  expect(new URLSearchParams(router.state.location.search).get('q')).toBe('Bramblewood Air')
})

test('a search in the address shows in the box, and Back clears it', async () => {
  const { router, box } = renderPage('/?q=Halcyon')
  expect(box.value).toBe('Halcyon')
  await act(() => router.navigate('/'))
  expect(box.value).toBe('')
})
