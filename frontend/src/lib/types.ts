// The API's request and response shapes, written by hand to match the backend.

export type StageId = 'new' | 'qualified' | 'proposal' | 'negotiation' | 'won' | 'lost'
export type StatusId = 'lead' | 'qualified' | 'customer'
export type ActivityType = 'note' | 'call' | 'email'

export type Meta = {
  today: string
  stages: { id: StageId; label: string; probability_pct: number; open: boolean }[]
  statuses: { id: StatusId; label: string }[]
  activity_types: { id: ActivityType; label: string }[]
}

export type Page<T> = { items: T[]; total: number; page: number; page_size: number }
export type Ref = { id: number; name: string }
export type FieldError = { field: string; message: string }

export type OrganizationListItem = {
  id: number
  name: string
  industry: string | null
  website: string | null
  contact_count: number
  open_deal_count: number
  open_pipeline_usd: number
}

export type OrganizationDeal = {
  id: number
  name: string
  stage: StageId
  value_usd: number
  probability_pct: number
  close_date: string
  is_late: boolean
  expected_revenue_usd: number
}

export type Organization = {
  id: number
  name: string
  website: string | null
  industry: string | null
  notes: string | null
  contacts: { id: number; name: string; job_title: string | null; status: StatusId }[]
  deals: OrganizationDeal[]
  figures: { open_pipeline_usd: number; expected_revenue_usd: number; revenue_won_usd: number }
}

export type OrganizationInput = {
  name: string
  website: string | null
  industry: string | null
  notes: string | null
}

export type ContactListItem = {
  id: number
  name: string
  status: StatusId
  organization_id: number | null
  organization_name: string | null
  job_title: string | null
  email: string | null
  phone: string | null
}

export type ContactPage = Page<ContactListItem> & {
  status_counts: Record<StatusId | 'all', number>
}

export type Contact = {
  id: number
  name: string
  email: string | null
  phone: string | null
  job_title: string | null
  organization_id: number | null
  status: StatusId
  organization: { id: number; name: string; industry: string | null; website: string | null } | null
  deals: {
    id: number
    name: string
    stage: StageId
    value_usd: number
    close_date: string
    is_late: boolean
  }[]
}

export type ContactInput = {
  name: string
  email: string | null
  phone: string | null
  job_title: string | null
  organization_id: number | null
  status: StatusId
}

export type DealListItem = {
  id: number
  name: string
  organization_id: number
  organization_name: string
  contact_id: number | null
  contact_name: string | null
  stage: StageId
  value_usd: number
  probability_pct: number
  close_date: string
  expected_revenue_usd: number
  is_late: boolean
}

export type Deal = {
  id: number
  name: string
  organization_id: number
  contact_id: number | null
  stage: StageId
  value_usd: number
  probability_pct: number
  close_date: string
  saved_expected_close_date: string | null
  position: number
  organization: Ref
  contact: Ref | null
  expected_revenue_usd: number
  is_late: boolean
}

export type NewCustomer = { id: number; name: string; from_status: StatusId }
export type DealWriteResult = Deal & { became_customer: NewCustomer | null }

export type DealInput = {
  name: string
  organization_id: number
  contact_id: number | null
  stage: StageId
  value_usd: number
  probability_pct: number
  close_date: string
}

export type ActivityInput = {
  type: ActivityType
  description: string
  occurred_at: string
  follow_up_date: string | null
  follow_up_done: boolean
  contact_id?: number
  deal_id?: number
}

export type Activity = {
  id: number
  type: ActivityType
  contact_id: number | null
  deal_id: number | null
  description: string
  occurred_at: string
  follow_up_date: string | null
  follow_up_done: boolean
}

export type FollowUpState = 'overdue' | 'upcoming' | 'later' | null

export type TimelineEntry =
  | {
      kind: 'activity'
      id: number
      at: string
      contact: Ref | null
      deal: Ref | null
      activity: {
        type: ActivityType
        description: string
        follow_up_date: string | null
        follow_up_done: boolean
        follow_up_state: FollowUpState
      }
    }
  | {
      kind: 'stage' | 'status'
      id: number
      at: string
      contact: Ref | null
      deal: Ref | null
      from: string
      to: string
    }

export type TimelinePage = { items: TimelineEntry[]; next_cursor: string | null }

export type Card = {
  id: number
  name: string
  stage: StageId
  value_usd: number
  probability_pct: number
  close_date: string
  organization_name: string
  contact_name: string | null
  is_late: boolean
}

export type Board = { columns: { stage: StageId; cards: Card[] }[] }

export type DeleteCheck = {
  organization: {
    contact_count: number
    deals: {
      id: number
      name: string
      stage: StageId
      value_usd: number
      close_date: string
      activity_count: number
    }[]
  }
  contact: { deal_count: number; activity_count: number }
  deal: { activity_count: number }
}

export type FollowUpItem = {
  id: number
  type: ActivityType
  description: string
  follow_up_date: string
  contact: Ref | null
  deal: Ref | null
}

export type MonthFigures = {
  month: string
  start: string
  end: string
  won_value_usd: number
  won_count: number
  lost_value_usd: number
  lost_count: number
}

export type Dashboard = {
  today: string
  window: { start: string; end: string }
  revenue_won: { value_usd: number; count: number; average_usd: number | null }
  lost: { value_usd: number; count: number }
  open_pipeline: { value_usd: number; count: number; expected_revenue_usd: number }
  win_rate: { won: number; lost: number; pct: number | null }
  months: MonthFigures[]
  by_stage: { stage: StageId; count: number; value_usd: number; expected_revenue_usd: number }[]
  /** What reached each stage, and of the deals that went no further, those still open and those lost. */
  funnel: {
    stage: StageId
    value_usd: number
    count: number
    open_here: { value_usd: number; count: number }
    lost_here: { value_usd: number; count: number }
  }[]
  follow_ups: { overdue: FollowUpItem[]; upcoming: FollowUpItem[] }
  recent: TimelineEntry[]
  counts: { organizations: number; contacts: number; deals: number }
}
