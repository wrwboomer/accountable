import {
  activityWording,
  contactWording,
  dealRowQuestion,
  dealWording,
  organizationBlockedWording,
  organizationWording,
} from './deleteWording'

test('organization', () => {
  expect(organizationWording('Bramblewood Air', 4)).toEqual({
    title: 'Delete Bramblewood Air?',
    sentences: ["Its 4 contacts will be kept, with no organization.", "This can't be undone."],
    button: 'Delete organization',
  })
  expect(organizationWording('Acme Air', 1).sentences[0]).toBe(
    'Its 1 contact will be kept, with no organization.',
  )
  expect(organizationWording('Acme Air', 0).sentences).toEqual(["This can't be undone."])
  expect(organizationBlockedWording('Bramblewood Air', 3)).toBe(
    'Bramblewood Air still has 3 deals. Move each one to another organization or delete it, then you can delete Bramblewood Air.',
  )
  expect(organizationBlockedWording('Acme Air', 1)).toMatch(/^Acme Air still has 1 deal\./)
})

test('contact', () => {
  expect(contactWording('Dana Whitfield', 6, 2).sentences).toEqual([
    '6 activities logged on Dana Whitfield will be deleted.',
    '2 deals will be kept, with no main contact.',
    "This can't be undone.",
  ])
  expect(contactWording('Dana Whitfield', 1, 1).sentences.slice(0, 2)).toEqual([
    '1 activity logged on Dana Whitfield will be deleted.',
    '1 deal will be kept, with no main contact.',
  ])
  expect(contactWording('Dana Whitfield', 0, 0).sentences).toEqual(["This can't be undone."])
  expect(contactWording('Dana Whitfield', 0, 0).button).toBe('Delete contact')
})

test('deal', () => {
  expect(dealWording('Fleet planning study', 5)).toEqual({
    title: 'Delete Fleet planning study?',
    sentences: ['Its 5 activities will be deleted.', "This can't be undone."],
    button: 'Delete deal',
  })
  expect(dealWording('Fleet planning study', 0).sentences).toEqual(["This can't be undone."])
  expect(dealRowQuestion(5)).toBe('Delete this deal and its 5 activities?')
  expect(dealRowQuestion(1)).toBe('Delete this deal and its 1 activity?')
  expect(dealRowQuestion(0)).toBe('Delete this deal?')
})

test('activity', () => {
  const wording = activityWording('call', new Date(2026, 10, 12, 15).toISOString())
  expect(wording.title).toBe('Delete this call from November 12, 2026?')
  expect(wording.button).toBe('Delete')
})
