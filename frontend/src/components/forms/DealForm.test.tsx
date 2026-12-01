import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { DealForm } from './DealForm'

const META = {
  today: '2026-11-30',
  stages: [
    { id: 'new', label: 'New', probability_pct: 10, open: true },
    { id: 'qualified', label: 'Qualified', probability_pct: 25, open: true },
    { id: 'proposal', label: 'Proposal', probability_pct: 50, open: true },
    { id: 'negotiation', label: 'Negotiation', probability_pct: 75, open: true },
    { id: 'won', label: 'Won', probability_pct: 100, open: false },
    { id: 'lost', label: 'Lost', probability_pct: 0, open: false },
  ],
  statuses: [],
  activity_types: [],
}

function respond(url: string) {
  if (url.startsWith('/api/meta')) return META
  if (url.startsWith('/api/organizations')) {
    return { items: [{ id: 7, name: 'Bramblewood Air' }], total: 1, page: 1, page_size: 20 }
  }
  if (url.startsWith('/api/contacts')) {
    return { items: [{ id: 4, name: 'Dana Whitfield' }], total: 1, page: 1, page_size: 20, status_counts: {} }
  }
  throw new Error(`Unexpected request ${url}`)
}

beforeEach(() => {
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) => Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(respond(url)) })),
  )
})
afterEach(() => vi.unstubAllGlobals())

function renderForm() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <DealForm open onOpenChange={() => {}} />
    </QueryClientProvider>,
  )
}

async function chooseStage(name: string) {
  await userEvent.click(screen.getByRole('combobox', { name: 'Stage' }))
  await userEvent.click(await screen.findByRole('option', { name }))
}

test('choosing a stage fills in the probability and close date', async () => {
  renderForm()
  const probability = await screen.findByLabelText(/Probability/)
  expect(probability).toHaveValue('10')
  expect(screen.getByRole('button', { name: /Expected close date: Dec 30, 2026/ })).toBeInTheDocument()

  await chooseStage('Proposal')
  expect(probability).toHaveValue('50')
  expect(screen.getByText('Usual for Proposal: 50%')).toBeInTheDocument()

  await chooseStage('Won')
  expect(probability).toHaveValue('100')
  expect(screen.getByRole('button', { name: /^Close date: Nov 30, 2026/ })).toBeInTheDocument()
})

test('the main contact picker waits for an organization', async () => {
  renderForm()
  const contact = await screen.findByRole('button', { name: /Main contact/ })
  expect(contact).toBeDisabled()
  expect(contact).toHaveTextContent('Choose an organization first')

  await userEvent.click(screen.getByRole('button', { name: /Organization/ }))
  const list = await screen.findByRole('listbox')
  await userEvent.click(await within(list).findByText('Bramblewood Air'))

  expect(screen.getByRole('button', { name: /Main contact/ })).toBeEnabled()
})
