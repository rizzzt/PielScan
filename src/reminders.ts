export const frequencies = { once: 'Una vez', daily: 'Cada día', weekly: 'Cada semana' } as const
export type Frequency = keyof typeof frequencies
export type ReminderInput = { activity: string; start: string; time: string; frequency: Frequency }
export type Occurrence = { activity: string; date: string; time: string; reminderId: string; completedOn?: string }
export type Reminder = ReminderInput & { id: string; owner: [string, string]; active: boolean; done: Record<string, Occurrence> }

export function localDate(date = new Date()) {
  const pad = (part: number) => String(part).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

function dateFromKey(key: string) {
  return new Date(`${key}T12:00:00`)
}

function addDays(day: string, count: number) {
  const date = dateFromKey(day)
  date.setDate(date.getDate() + count)
  return localDate(date)
}

export function occurrenceKey(item: Occurrence) {
  return `${item.date}T${item.time}`
}

export function occurrence(reminder: Reminder, date: string): Occurrence {
  return { activity: reminder.activity, date, time: reminder.time, reminderId: reminder.id }
}

export function nextReminder(reminder: Reminder, today: string): Occurrence | undefined {
  if (!reminder.active) return
  let date = reminder.start > today || reminder.frequency === 'once' ? reminder.start : today
  if (reminder.frequency === 'weekly' && date === today) {
    const delta = (dateFromKey(reminder.start).getDay() - dateFromKey(today).getDay() + 7) % 7
    date = addDays(today, delta)
  }
  let item = occurrence(reminder, date)
  while (reminder.done[occurrenceKey(item)]) {
    if (reminder.frequency === 'once') return
    date = addDays(date, reminder.frequency === 'weekly' ? 7 : 1)
    item = occurrence(reminder, date)
  }
  return item
}

export function upcoming(reminders: Reminder[], today: string) {
  return reminders.flatMap(reminder => nextReminder(reminder, today) ?? [])
    .sort((a, b) => occurrenceKey(a).localeCompare(occurrenceKey(b)))
}

export function occurrenceLabel(item: Occurrence, today: string) {
  const day = item.date === today ? 'Hoy' :
    item.date === addDays(today, 1) ? 'Mañana' :
    new Intl.DateTimeFormat('es', { day: 'numeric', month: 'short' }).format(dateFromKey(item.date))
  return `${day} · ${item.time}`
}
