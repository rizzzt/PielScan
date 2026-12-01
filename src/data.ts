import { openPielScanDB } from './storage'
import type { ObservationInput } from './observations'
import type { HealthOption } from './health-profile'
import { localDate, occurrenceKey, type Occurrence, type Reminder, type ReminderInput } from './reminders'
import { samplePosts, type Post } from './community-data'

export const priorities = [
  { id: 'movilidad', label: 'Cambios de posición' },
  { id: 'piel', label: 'Revisión de la piel' },
  { id: 'registros', label: 'Seguimiento de registros' },
  { id: 'aprendizaje', label: 'Aprender sobre prevención' },
] as const

export type Priority = typeof priorities[number]['id']
export type Profile = {
  caregiver: { name: string; relationship: string }
  olderAdult: { id?: string; name: string; age: string; gender?: string; sex?: string; weightKg?: string; photo?: string }
  health: { conditions: string; medications: string; conditionsSelected?: HealthOption[]; otherConditions?: string; allergies?: string; notes?: string }
  priorities: Priority[]
  access: { largeText: boolean; readAloud: boolean }
}
export type CareProfile = Pick<Profile, 'olderAdult' | 'health' | 'priorities'>
export const personId = (person: Profile['olderAdult']) => person.id ?? 'principal'

export type LocalProfile = {
  id: string
  profile: Profile
  step: number
  completed: boolean
  example?: boolean
  inactivePeople: CareProfile[]
  setupVersion?: number
}

const database = openPielScanDB(() => window.dispatchEvent(new Event('pielscan:storage-blocked')))

export const blankCareProfile = (): CareProfile => ({
  olderAdult: { id: crypto.randomUUID(), name: '', age: '', sex: '', weightKg: '' },
  health: { conditions: '', medications: '' },
  priorities: [],
})

export const blankProfile = (): Profile => ({
  ...blankCareProfile(),
  caregiver: { name: '', relationship: '' },
  access: { largeText: false, readAloud: false },
})

function createExampleProfile() {
  const profile = blankProfile()
  profile.caregiver = { name: 'Cuidador de ejemplo', relationship: 'Hija o hijo' }
  profile.olderAdult = { ...profile.olderAdult, name: 'Persona de ejemplo', age: '74', sex: 'Femenino', photo: '/elena.jpg' }
  profile.priorities = ['movilidad', 'piel']
  return profile
}

export function peopleFor(local: LocalProfile) {
  const { olderAdult, health, priorities } = local.profile
  return [{ olderAdult, health, priorities }, ...local.inactivePeople]
}

export async function getActiveProfile() {
  const db = await database
  const id = await db.get('selection', 'current')
  return id ? db.get('profiles', id) : undefined
}

export async function listLocalProfiles() {
  const profiles = await (await database).getAll('profiles')
  return profiles.map(({ id, profile, completed, example }) => ({
    id, caregiver: profile.caregiver.name, person: profile.olderAdult.name, completed, example,
  })).sort((a, b) => Number(Boolean(a.example)) - Number(Boolean(b.example)) || a.caregiver.localeCompare(b.caregiver, 'es'))
}

export async function saveLocalProfile(local: LocalProfile) {
  const tx = (await database).transaction('profiles', 'readwrite')
  const current = await tx.store.get(local.id)
  if (!current || personId(current.profile.olderAdult) !== personId(local.profile.olderAdult)) {
    await tx.done
    throw new Error('El perfil activo cambió. Vuelve a abrir la edición.')
  }
  await tx.store.put(local)
  await tx.done
}

export async function openLocalProfile(id?: string) {
  const tx = (await database).transaction(['profiles', 'selection'], 'readwrite')
  const profiles = tx.objectStore('profiles')
  let local = id ? await profiles.get(id) : undefined
  if (!local && id && id !== 'ejemplo') {
    await tx.done
    throw new Error('Ese perfil ya no está disponible.')
  }
  if (!local) {
    const example = id === 'ejemplo'
    local = {
      id: id ?? crypto.randomUUID(), profile: example ? createExampleProfile() : blankProfile(),
      step: example ? 4 : 0, completed: example, example, inactivePeople: [],
    }
    await profiles.add(local)
  }
  await tx.objectStore('selection').put(local.id, 'current')
  await tx.done
  return local
}

export async function closeLocalProfile() {
  await (await database).delete('selection', 'current')
}

function profileOwner(local: LocalProfile): [string, string] {
  return [local.id, personId(local.profile.olderAdult)]
}

type PersonChange = { select: string } | { add: CareProfile } | { remove: string }

export async function changeCareProfile(ownerId: string, change: PersonChange) {
  const db = await database
  const tx = db.transaction(['profiles', 'observations', 'reminders'], 'readwrite')
  const profiles = tx.objectStore('profiles')
  const local = await profiles.get(ownerId)
  if (!local) {
    await tx.done
    throw new Error('El perfil de cuidador ya no está disponible.')
  }
  const people = peopleFor(local)
  let active = people[0]
  if ('add' in change) {
    active = change.add
    people.push(active)
  } else {
    const id = 'select' in change ? change.select : change.remove
    const index = people.findIndex(person => personId(person.olderAdult) === id)
    if (index < 0) {
      await tx.done
      throw new Error('El perfil ya no está disponible.')
    }
    if ('remove' in change) {
      people.splice(index, 1)
      if (personId(active.olderAdult) === id) active = people[0] ?? blankCareProfile()
      const range = IDBKeyRange.only([ownerId, id])
      for (const name of ['observations', 'reminders'] as const) {
        const store = tx.objectStore(name)
        for (const key of await store.index('by-profile').getAllKeys(range)) await store.delete(key)
      }
    } else {
      active = people[index]
    }
  }

  const inactivePeople = people.filter(person => person !== active)
  const completed = Boolean(active.olderAdult.name)
  const updated = { ...local, profile: { ...local.profile, ...active }, inactivePeople, completed, step: completed ? 4 : 1 }
  await profiles.put(updated)
  await tx.done
  return updated
}

export async function resetLocalData(ownerId: string, remove: boolean) {
  const tx = (await database).transaction(['profiles', 'selection', 'observations', 'reminders', 'community'], 'readwrite')
  const profiles = tx.objectStore('profiles')
  const local = await profiles.get(ownerId)
  if (!local) {
    await tx.done
    throw new Error('El perfil de cuidador ya no está disponible.')
  }
  const ownerRange = IDBKeyRange.bound([ownerId], [ownerId, []])
  for (const name of ['observations', 'reminders'] as const) {
    const store = tx.objectStore(name)
    for (const key of await store.index('by-profile').getAllKeys(ownerRange)) await store.delete(key)
  }
  const posts = tx.objectStore('community')
  for (const key of await posts.index('by-owner').getAllKeys(ownerId)) await posts.delete(key)

  if (remove) {
    await profiles.delete(ownerId)
    const selection = tx.objectStore('selection')
    if (await selection.get('current') === ownerId) await selection.delete('current')
    await tx.done
    return undefined
  }

  const reset = { ...local, profile: local.example ? createExampleProfile() : blankProfile(), inactivePeople: [], completed: Boolean(local.example), step: local.example ? 4 : 0 }
  await profiles.put(reset)
  await tx.done
  return reset
}

export async function listObservations(local: LocalProfile) {
  const records = await (await database).getAllFromIndex('observations', 'by-profile', profileOwner(local))
  return records.sort((first, second) => second.createdAt - first.createdAt)
}

export async function addObservation(local: LocalProfile, input: ObservationInput) {
  const record = { ...input, id: crypto.randomUUID(), owner: profileOwner(local), createdAt: Date.now() }
  const tx = (await database).transaction(['profiles', 'observations'], 'readwrite')
  const latest = await tx.objectStore('profiles').get(local.id)
  if (!latest || !peopleFor(latest).some(person => personId(person.olderAdult) === record.owner[1])) {
    await tx.done
    throw new Error('La persona a tu cuidado ya no está disponible.')
  }
  await tx.objectStore('observations').add(record)
  await tx.done
  return record
}

export async function changeObservation(local: LocalProfile, id: string, input?: ObservationInput) {
  const transaction = (await database).transaction('observations', 'readwrite')
  const record = await transaction.store.get(id)
  const [ownerId, profile] = profileOwner(local)
  if (!record || record.owner[0] !== ownerId || record.owner[1] !== profile) {
    await transaction.done
    throw new Error('El registro ya no está disponible.')
  }
  const updated = input ? { ...record, ...input } : undefined
  if (updated) await transaction.store.put(updated)
  else await transaction.store.delete(id)
  await transaction.done
  return updated
}

export async function listReminders(local: LocalProfile) {
  return (await database).getAllFromIndex('reminders', 'by-profile', profileOwner(local))
}

type ReminderChange = { input: ReminderInput } | { active: boolean } | { item: Occurrence; completed: boolean } | { remove: true }

export async function createReminder(local: LocalProfile, input: ReminderInput) {
  const reminder: Reminder = { ...input, id: crypto.randomUUID(), owner: profileOwner(local), active: true, done: {} }
  const tx = (await database).transaction(['profiles', 'reminders'], 'readwrite')
  const latest = await tx.objectStore('profiles').get(local.id)
  if (!latest || !peopleFor(latest).some(person => personId(person.olderAdult) === reminder.owner[1])) {
    await tx.done
    throw new Error('La persona a tu cuidado ya no está disponible.')
  }
  await tx.objectStore('reminders').add(reminder)
  await tx.done
  return reminder
}

export async function updateReminder(local: LocalProfile, id: string, change: ReminderChange) {
  const tx = (await database).transaction('reminders', 'readwrite')
  const reminder = await tx.store.get(id)
  const [ownerId, profile] = profileOwner(local)
  if (!reminder || reminder.owner[0] !== ownerId || reminder.owner[1] !== profile) {
    await tx.done
    throw new Error('El recordatorio ya no está disponible.')
  }
  if ('remove' in change) {
    await tx.store.delete(id)
    await tx.done
    return
  }
  if ('input' in change) Object.assign(reminder, change.input)
  if ('active' in change) reminder.active = change.active
  if ('item' in change) {
    const key = occurrenceKey(change.item)
    if (change.completed) reminder.done[key] = { ...change.item, completedOn: localDate() }
    else delete reminder.done[key]
  }
  await tx.store.put(reminder)
  await tx.done
  return reminder
}

export async function listCommunity(ownerId: string) {
  const stored = await (await database).getAllFromIndex('community', 'by-owner', ownerId)
  const updated = new Set(stored.map(post => post.id))
  return [...stored, ...samplePosts.filter(post => !updated.has(post.id))].sort((a, b) => b.date - a.date)
}

export async function writeCommunity(ownerId: string, id: string, update: (previous?: Post) => Post) {
  const transaction = (await database).transaction(['profiles', 'community'], 'readwrite')
  if (!await transaction.objectStore('profiles').getKey(ownerId)) {
    await transaction.done
    throw new Error('El perfil de cuidador ya no está disponible.')
  }
  const community = transaction.objectStore('community')
  const previous = await community.get([ownerId, id]) ?? samplePosts.find(post => post.id === id)
  const post = { ...update(previous), owner: ownerId }
  await community.put(post)
  await transaction.done
  return post
}

export async function readPhoto(file: Blob, maxSize = 600) {
  const url = URL.createObjectURL(file)
  try {
    const picture = new Image()
    picture.src = url
    await picture.decode()
    const scale = Math.min(1, maxSize / Math.max(picture.naturalWidth, picture.naturalHeight))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(picture.naturalWidth * scale))
    canvas.height = Math.max(1, Math.round(picture.naturalHeight * scale))
    const context = canvas.getContext('2d')
    if (!context) throw new Error('No se pudo preparar la imagen.')
    context.drawImage(picture, 0, 0, canvas.width, canvas.height)
    return canvas.toDataURL('image/jpeg', 0.8)
  } finally {
    URL.revokeObjectURL(url)
  }
}
