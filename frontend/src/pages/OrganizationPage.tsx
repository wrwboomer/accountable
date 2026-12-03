import { Pencil, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { LateChip, StageChip, StatusChip } from '@/components/chips'
import { DeleteDialog, type DeleteTarget } from '@/components/DeleteDialog'
import { ContactForm } from '@/components/forms/ContactForm'
import { DealForm } from '@/components/forms/DealForm'
import { OrganizationForm } from '@/components/forms/OrganizationForm'
import { PageLoading } from '@/components/layout/Loading'
import { NotFound } from '@/components/layout/NotFound'
import { Timeline } from '@/components/Timeline'
import { Button } from '@/components/ui/button'
import { ApiError } from '@/lib/api'
import { dateShort, usd, websiteHref } from '@/lib/format'
import { useOrganization } from '@/lib/queries'
import { Figure, Panel, RecordHeader } from './recordParts'

export function OrganizationPage() {
  const id = Number(useParams().id)
  const org = useOrganization(id)
  const navigate = useNavigate()
  const [editing, setEditing] = useState(false)
  const [deleting, setDeleting] = useState<DeleteTarget | null>(null)
  const [adding, setAdding] = useState<'contact' | 'deal' | null>(null)

  if (org.error instanceof ApiError && org.error.status === 404) {
    return (
      <NotFound
        message="This organization doesn't exist. It may have been deleted."
        backTo="/organizations"
        backLabel="Back to Organizations"
      />
    )
  }
  if (!org.data) return <PageLoading />
  const o = org.data
  const ref = { id: o.id, name: o.name }

  return (
    <div className="mx-auto max-w-[1440px]">
      <RecordHeader
        title={o.name}
        chips={
          o.industry && (
            <span className="rounded-full bg-midnight/[0.07] px-2.5 py-0.5 text-[12px] font-medium">{o.industry}</span>
          )
        }
        subtitle={
          o.website && (
            <a
              href={websiteHref(o.website)}
              target="_blank"
              rel="noreferrer"
              className="text-cerulean-text hover:underline"
            >
              {o.website.replace(/^https?:\/\/(www\.)?/, '')}
            </a>
          )
        }
        actions={
          <>
            <Button variant="secondary" onClick={() => setEditing(true)}>
              <Pencil size={15} /> Edit
            </Button>
            <Button variant="secondary" onClick={() => setDeleting({ kind: 'organization', id: o.id, name: o.name })}>
              <Trash2 size={15} /> Delete
            </Button>
          </>
        }
      />
      <div className="mb-6 grid grid-cols-3 gap-6">
        <Figure label="Open pipeline" value={usd(o.figures.open_pipeline_usd)} />
        <Figure label="Expected revenue" value={usd(o.figures.expected_revenue_usd)} />
        <Figure label="Revenue won to date" value={usd(o.figures.revenue_won_usd)} />
      </div>
      <div className="grid grid-cols-12 gap-6">
        <div className="col-span-5 space-y-6">
          <Panel title="Details">
            <dl className="grid grid-cols-[7rem_1fr] gap-y-2 text-[14px]">
              <dt className="text-muted">Website</dt>
              <dd>{o.website ?? <span className="text-mist-muted">None</span>}</dd>
              <dt className="text-muted">Industry</dt>
              <dd>{o.industry ?? <span className="text-mist-muted">None</span>}</dd>
              <dt className="text-muted">Notes</dt>
              <dd className="whitespace-pre-line">{o.notes ?? <span className="text-mist-muted">None</span>}</dd>
            </dl>
          </Panel>
          <Panel
            title="Contacts"
            action={
              <Button size="sm" variant="secondary" onClick={() => setAdding('contact')}>
                <Plus size={15} /> Add contact
              </Button>
            }
          >
            {o.contacts.length === 0 ? (
              <p className="text-[13.5px] text-muted">No contacts yet.</p>
            ) : (
              <ul className="divide-y divide-divider">
                {o.contacts.map((c) => (
                  <li key={c.id} className="flex items-center gap-3 py-2.5">
                    <div className="min-w-0 flex-1">
                      <Link to={`/contacts/${c.id}`} className="font-medium hover:underline">
                        {c.name}
                      </Link>
                      {c.job_title && <div className="truncate text-[12.5px] text-muted">{c.job_title}</div>}
                    </div>
                    <StatusChip status={c.status} />
                  </li>
                ))}
              </ul>
            )}
          </Panel>
          <Panel
            title="Deals"
            action={
              <Button size="sm" variant="secondary" onClick={() => setAdding('deal')}>
                <Plus size={15} /> Add deal
              </Button>
            }
          >
            {o.deals.length === 0 ? (
              <p className="text-[13.5px] text-muted">No deals yet.</p>
            ) : (
              <ul className="divide-y divide-divider">
                {o.deals.map((d) => (
                  <li key={d.id} className="py-2.5">
                    <div className="flex items-center gap-2">
                      <Link to={`/deals/${d.id}`} className="min-w-0 flex-1 truncate font-medium hover:underline">
                        {d.name}
                      </Link>
                      <StageChip stage={d.stage} />
                    </div>
                    <div className="mt-0.5 flex items-center gap-3 text-[12.5px]">
                      <span className="font-mono font-medium">{usd(d.value_usd)}</span>
                      <span
                        className={`tabular ml-auto ${d.is_late ? 'font-medium text-raspberry-strong' : 'text-muted'}`}
                      >
                        {dateShort(d.close_date)}
                      </span>
                      {d.is_late && <LateChip />}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
        <div className="col-span-7">
          <Panel title="Timeline">
            <p className="mb-4 rounded-control bg-page px-3 py-2 text-[13px] text-muted">
              Activities are logged on contacts and deals. This timeline shows everything on this organization's
              contacts and deals.
            </p>
            <Timeline scope="organizations" id={o.id} />
          </Panel>
        </div>
      </div>
      <OrganizationForm open={editing} onOpenChange={setEditing} organizationId={o.id} />
      <ContactForm
        open={adding === 'contact'}
        onOpenChange={(open) => !open && setAdding(null)}
        initial={{ organization: ref }}
      />
      <DealForm
        open={adding === 'deal'}
        onOpenChange={(open) => !open && setAdding(null)}
        initial={{ organization: ref }}
      />
      <DeleteDialog target={deleting} onClose={() => setDeleting(null)} onDeleted={() => navigate('/organizations')} />
    </div>
  )
}
