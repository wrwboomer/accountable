import { Mail, MessageSquarePlus, Pencil, Phone, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { LateChip, StageChip, StatusChip } from '@/components/chips'
import { DeleteDialog, type DeleteTarget } from '@/components/DeleteDialog'
import { ActivityForm } from '@/components/forms/ActivityForm'
import { ContactForm } from '@/components/forms/ContactForm'
import { PageLoading } from '@/components/layout/Loading'
import { NotFound } from '@/components/layout/NotFound'
import { Timeline } from '@/components/Timeline'
import { Button } from '@/components/ui/button'
import { ApiError } from '@/lib/api'
import { dateShort, usd, websiteHref } from '@/lib/format'
import { useContact } from '@/lib/queries'
import type { Contact } from '@/lib/types'
import { Panel, RecordHeader } from './recordParts'

export function ContactPage() {
  const id = Number(useParams().id)
  const contact = useContact(id)
  const navigate = useNavigate()
  const [editing, setEditing] = useState(false)
  const [logging, setLogging] = useState(false)
  const [deleting, setDeleting] = useState<DeleteTarget | null>(null)

  if (contact.error instanceof ApiError && contact.error.status === 404) {
    return (
      <NotFound
        message="This contact doesn't exist. It may have been deleted."
        backTo="/contacts"
        backLabel="Back to Contacts"
      />
    )
  }
  if (!contact.data) return <PageLoading />
  const c = contact.data

  return (
    <div className="mx-auto max-w-[1440px]">
      <RecordHeader
        title={c.name}
        chips={<StatusChip status={c.status} />}
        subtitle={<ContactSubtitle contact={c} />}
        actions={
          <>
            <Button onClick={() => setLogging(true)}>
              <MessageSquarePlus size={16} /> Log activity
            </Button>
            <Button variant="secondary" onClick={() => setEditing(true)}>
              <Pencil size={15} /> Edit
            </Button>
            <Button variant="secondary" onClick={() => setDeleting({ kind: 'contact', id: c.id, name: c.name })}>
              <Trash2 size={15} /> Delete
            </Button>
          </>
        }
      />
      <div className="grid grid-cols-12 gap-6">
        <div className="col-span-5 space-y-6">
          <Panel title="Details">
            <ContactDetails contact={c} />
          </Panel>
          <Panel title="Organization">
            <ContactOrganization organization={c.organization} />
          </Panel>
          <Panel title="Deals as main contact">
            <MainContactDeals deals={c.deals} />
          </Panel>
        </div>
        <div className="col-span-7">
          <Panel title="Timeline">
            <Timeline scope="contacts" id={c.id} onLog={() => setLogging(true)} />
          </Panel>
        </div>
      </div>
      <ContactForm open={editing} onOpenChange={setEditing} contactId={c.id} />
      <ActivityForm open={logging} onOpenChange={setLogging} record={{ contact_id: c.id }} />
      <DeleteDialog target={deleting} onClose={() => setDeleting(null)} onDeleted={() => navigate('/contacts')} />
    </div>
  )
}

/** Job title and organization, email and phone. */
function ContactSubtitle({ contact: c }: { contact: Contact }) {
  return (
    <>
      {(c.job_title || c.organization) && (
        <span>
          {c.job_title}
          {c.job_title && c.organization && ' at '}
          {c.organization && (
            <Link to={`/organizations/${c.organization.id}`} className="font-medium text-cerulean-text hover:underline">
              {c.organization.name}
            </Link>
          )}
        </span>
      )}
      {c.email && (
        <a href={`mailto:${c.email}`} className="inline-flex items-center gap-1 text-cerulean-text hover:underline">
          <Mail size={14} /> {c.email}
        </a>
      )}
      {c.phone && (
        <span className="tabular inline-flex items-center gap-1">
          <Phone size={14} /> {c.phone}
        </span>
      )}
    </>
  )
}

function ContactDetails({ contact: c }: { contact: Contact }) {
  return (
    <dl className="grid grid-cols-[7rem_1fr] gap-y-2 text-[14px]">
      <dt className="text-muted">Email</dt>
      <dd className="truncate">{c.email ?? <span className="text-mist-muted">None</span>}</dd>
      <dt className="text-muted">Phone</dt>
      <dd className="tabular">{c.phone ?? <span className="text-mist-muted">None</span>}</dd>
      <dt className="text-muted">Job title</dt>
      <dd>{c.job_title ?? <span className="text-mist-muted">None</span>}</dd>
    </dl>
  )
}

function ContactOrganization({ organization }: { organization: Contact['organization'] }) {
  return (
    <>
      {organization ? (
        <div className="text-[14px]">
          <Link to={`/organizations/${organization.id}`} className="font-medium hover:underline">
            {organization.name}
          </Link>
          {organization.industry && <div className="text-muted">{organization.industry}</div>}
          {organization.website && (
            <a
              href={websiteHref(organization.website)}
              target="_blank"
              rel="noreferrer"
              className="text-cerulean-text hover:underline"
            >
              {organization.website.replace(/^https?:\/\/(www\.)?/, '')}
            </a>
          )}
        </div>
      ) : (
        <p className="text-[13.5px] text-mist-muted">No organization</p>
      )}
    </>
  )
}

function MainContactDeals({ deals }: { deals: Contact['deals'] }) {
  return (
    <>
      {deals.length === 0 ? (
        <p className="text-[13.5px] text-muted">Not the main contact on any deal.</p>
      ) : (
        <ul className="divide-y divide-divider">
          {deals.map((d) => (
            <li key={d.id} className="py-2.5">
              <div className="flex items-center gap-2">
                <Link to={`/deals/${d.id}`} className="min-w-0 flex-1 truncate font-medium hover:underline">
                  {d.name}
                </Link>
                <StageChip stage={d.stage} />
              </div>
              <div className="mt-0.5 flex items-center gap-3 text-[12.5px]">
                <span className="font-mono font-medium">{usd(d.value_usd)}</span>
                <span className={`tabular ml-auto ${d.is_late ? 'font-medium text-raspberry-strong' : 'text-muted'}`}>
                  {dateShort(d.close_date)}
                </span>
                {d.is_late && <LateChip />}
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
