import { Check, Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { Dashboard } from '@/lib/types'

export type FirstRecord = 'organization' | 'contact' | 'deal'

/** Shown until there is at least one organization, contact and deal (SCR-29). Each step has a
 * button that opens its form; a finished step shows a check. */
export function GetStarted({ counts, onAdd }: { counts: Dashboard['counts']; onAdd: (kind: FirstRecord) => void }) {
  const steps: { kind: FirstRecord; title: string; line: string; done: boolean; blocked?: boolean }[] = [
    {
      kind: 'organization',
      title: 'Add an organization',
      line: 'The companies you do business with.',
      done: counts.organizations > 0,
    },
    { kind: 'contact', title: 'Add a contact', line: 'The people you talk to there.', done: counts.contacts > 0 },
    {
      kind: 'deal',
      title: 'Add a deal',
      line:
        counts.organizations > 0 ? "The work you're hoping to win." : 'Deals belong to an organization. Add one first.',
      done: counts.deals > 0,
      blocked: counts.organizations === 0,
    },
  ]
  return (
    <section aria-label="Get started" className="mb-6 rounded-panel bg-panel p-6">
      <h2 className="font-serif text-[22px] leading-7">Get started</h2>
      <p className="mt-1 text-[14px] text-muted">Add your first records and the dashboard fills in as you go.</p>
      <ol className="mt-5 grid grid-cols-3 gap-6">
        {steps.map((step, i) => (
          <li key={step.kind} className="flex gap-3">
            <span
              aria-hidden
              className={`grid size-7 shrink-0 place-items-center rounded-full font-mono text-[13px] font-semibold ${
                step.done ? 'bg-sea-green text-midnight' : 'bg-midnight/[0.06] text-midnight'
              }`}
            >
              {step.done ? <Check size={15} strokeWidth={3} /> : i + 1}
            </span>
            <div>
              <h3 className="font-semibold">
                {step.title}
                {step.done && <span className="ml-2 text-[13px] font-normal text-sea-green-text">Done</span>}
              </h3>
              <p className="mt-0.5 text-[13px] text-muted">{step.line}</p>
              {!step.done && (
                <Button className="mt-3" size="sm" disabled={step.blocked} onClick={() => onAdd(step.kind)}>
                  <Plus size={15} /> {step.title.replace(/^Add an? /, 'Add ')}
                </Button>
              )}
            </div>
          </li>
        ))}
      </ol>
    </section>
  )
}
