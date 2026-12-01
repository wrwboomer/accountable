import { Plus } from 'lucide-react'
import { useState } from 'react'
import { ContactForm } from '@/components/forms/ContactForm'
import { DealForm } from '@/components/forms/DealForm'
import { OrganizationForm } from '@/components/forms/OrganizationForm'
import { Placeholder } from '@/components/layout/Loading'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/button'
import { FollowUps } from '@/features/dashboard/FollowUps'
import { type FirstRecord, GetStarted } from '@/features/dashboard/GetStarted'
import { MidnightBand } from '@/features/dashboard/MidnightBand'
import { PipelineByStage } from '@/features/dashboard/PipelineByStage'
import { RecentActivity } from '@/features/dashboard/RecentActivity'
import { SalesFunnel } from '@/features/dashboard/SalesFunnel'
import { WonLostChart } from '@/features/dashboard/WonLostChart'
import { dateWithWeekday } from '@/lib/format'
import { useDashboard } from '@/lib/queries'

/** The dashboard (SCR-19 to SCR-29): how sales are going at a glance. It loads fresh figures each
 * time it opens (SCR-28), and every figure and chart part opens the Deals table behind it. */
export function DashboardPage() {
  const dashboard = useDashboard()
  const [adding, setAdding] = useState<FirstRecord | null>(null)
  const data = dashboard.data
  if (!data) return <DashboardLoading />

  const { counts } = data
  const gettingStarted = counts.organizations === 0 || counts.contacts === 0 || counts.deals === 0
  const close = (open: boolean) => !open && setAdding(null)
  return (
    <div className="mx-auto max-w-[1440px]">
      <PageHeader
        title="Dashboard"
        aside={<span className="font-serif text-[20px] text-muted">{dateWithWeekday(data.today)}</span>}
        action={
          <span title={counts.organizations === 0 ? 'Add an organization first' : undefined}>
            <Button disabled={counts.organizations === 0} onClick={() => setAdding('deal')}>
              <Plus size={16} /> Add deal
            </Button>
          </span>
        }
      />
      {gettingStarted && <GetStarted counts={counts} onAdd={setAdding} />}
      <div className="grid grid-cols-12 gap-6">
        <MidnightBand data={data} />
        <FollowUps className="col-span-4" followUps={data.follow_ups} today={data.today} />
        <PipelineByStage className="col-span-4" stages={data.by_stage} open={data.open_pipeline} />
        <WonLostChart className="col-span-4" months={data.months} won={data.revenue_won} lost={data.lost} />
        <SalesFunnel className="col-span-5" funnel={data.funnel} />
        <RecentActivity className="col-span-7" entries={data.recent} today={data.today} />
      </div>
      <OrganizationForm open={adding === 'organization'} onOpenChange={close} />
      <ContactForm open={adding === 'contact'} onOpenChange={close} />
      <DealForm open={adding === 'deal'} onOpenChange={close} />
    </div>
  )
}

/** Gray shapes in the dashboard's layout while it loads. */
function DashboardLoading() {
  return (
    <div role="status" aria-label="Loading" className="mx-auto max-w-[1440px]">
      <Placeholder className="mb-6 h-9 w-96" />
      <div className="grid grid-cols-12 gap-6">
        <Placeholder className="col-span-12 h-[380px] rounded-band" />
        {[1, 2, 3].map((panel) => (
          <Placeholder key={panel} className="col-span-4 h-[520px] rounded-panel" />
        ))}
      </div>
    </div>
  )
}
