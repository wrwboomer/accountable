// The delete dialogs' sentences, worded from the delete-check counts. Sentences about zero records
// are left out (BR-9).
import { dateLong } from '@/lib/format'
import type { ActivityType } from '@/lib/types'

export type Wording = { title: string; sentences: string[]; button: string }

const CANT_UNDO = "This can't be undone."

function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`
}

export function organizationWording(name: string, contactCount: number): Wording {
  const sentences = []
  if (contactCount > 0) {
    sentences.push(`Its ${plural(contactCount, 'contact', 'contacts')} will be kept, with no organization.`)
  }
  sentences.push(CANT_UNDO)
  return { title: `Delete ${name}?`, sentences, button: 'Delete organization' }
}

export function organizationBlockedWording(name: string, dealCount: number): string {
  return `${name} still has ${plural(dealCount, 'deal', 'deals')}. Move each one to another organization or delete it, then you can delete ${name}.`
}

export function contactWording(name: string, activityCount: number, dealCount: number): Wording {
  const sentences = []
  if (activityCount > 0) {
    sentences.push(
      `${plural(activityCount, 'activity', 'activities')} logged on ${name} will be deleted.`,
    )
  }
  if (dealCount > 0) {
    sentences.push(`${plural(dealCount, 'deal', 'deals')} will be kept, with no main contact.`)
  }
  sentences.push(CANT_UNDO)
  return { title: `Delete ${name}?`, sentences, button: 'Delete contact' }
}

export function dealWording(name: string, activityCount: number): Wording {
  const sentences = []
  if (activityCount > 0) {
    sentences.push(`Its ${plural(activityCount, 'activity', 'activities')} will be deleted.`)
  }
  sentences.push(CANT_UNDO)
  return { title: `Delete ${name}?`, sentences, button: 'Delete deal' }
}

/** The question in a row of the organization dialog before a deal is deleted. */
export function dealRowQuestion(activityCount: number): string {
  return activityCount > 0
    ? `Delete this deal and its ${plural(activityCount, 'activity', 'activities')}?`
    : 'Delete this deal?'
}

export function activityWording(type: ActivityType, occurredAt: string): Wording {
  return {
    title: `Delete this ${type} from ${dateLong(new Date(occurredAt))}?`,
    sentences: [CANT_UNDO],
    button: 'Delete',
  }
}
