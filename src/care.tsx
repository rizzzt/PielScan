import { useState } from 'react'
import { Bell, CalendarDays, Check, Clock3 } from 'lucide-react'
import type { LocalProfile } from './data'
import { Library } from './library'
import { frequencies, occurrenceKey, occurrenceLabel, upcoming, type Frequency, type Occurrence, type Reminder, type ReminderInput } from './reminders'
import { Back, Button, ErrorMessage, Field, PageHeading, Select, useScreenFocus } from './ui'

export type CareView = 'agenda' | 'library'
type AgendaActions = {
  create: (input: ReminderInput) => Promise<void>
  edit: (id: string, input: ReminderInput) => Promise<void>
  toggle: (id: string, active: boolean) => Promise<void>
  complete: (item: Occurrence, completed: boolean) => Promise<void>
  remove: (id: string) => Promise<void>
}

function ReminderForm({ initial, today, onSubmit, back, busy }: {
  initial?: Reminder; today: string; onSubmit: (input: ReminderInput) => void; back: () => void; busy: boolean
}) {
  const title = initial ? 'Editar recordatorio' : 'Nuevo recordatorio'
  const heading = useScreenFocus(title)
  return <form className="record-form" onSubmit={event => {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const activity = String(data.get('activity')).trim()
    if (activity) onSubmit({ activity, start: String(data.get('start')), time: String(data.get('time')), frequency: data.get('frequency') as Frequency })
  }}>
    <Back onClick={back} label="Volver a la agenda" disabled={busy} />
    <h2 ref={heading} tabIndex={-1}>{title}</h2>
    <Field label="Actividad"><input name="activity" required maxLength={90} defaultValue={initial?.activity} onInput={event => {
      event.currentTarget.setCustomValidity(event.currentTarget.value.trim() ? '' : 'Escribe el nombre de la actividad.')
    }} placeholder="Ej. Cambio de posición" /></Field>
    <div className="record-grid">
      <Field label="Fecha de inicio"><input name="start" type="date" required defaultValue={initial?.start ?? today} /></Field>
      <Field label="Hora"><input name="time" type="time" required defaultValue={initial?.time ?? '09:00'} /></Field>
    </div>
    <Field label="Frecuencia"><Select name="frequency" defaultValue={initial?.frequency ?? 'daily'}>{Object.entries(frequencies).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</Select></Field>
    <Button disabled={busy}>{initial ? 'Guardar cambios' : 'Guardar recordatorio'}</Button>
  </form>
}

function Agenda({ reminders, today, error: loadingError, loading, actions }: {
  reminders: Reminder[]; today: string; error: string; loading: boolean; actions: AgendaActions
}) {
  const [editing, setEditing] = useState<string>()
  const [deleting, setDeleting] = useState<string>()
  const [managing, setManaging] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')

  async function run(action: () => Promise<void>, message: string, finish?: () => void) {
    if (busy) return
    setBusy(true)
    setError('')
    setStatus('')
    try {
      await action()
      finish?.()
      setStatus(message)
    } catch (error) {
      setError(error instanceof Error ? error.message : 'No se pudo guardar el cambio. Inténtalo de nuevo.')
    } finally { setBusy(false) }
  }

  function agendaItem(item: Occurrence, state: 'pending' | 'done' | 'future') {
    const reminder = reminders.find(candidate => candidate.id === item.reminderId)
    const done = state === 'done'
    const label = done ? 'Deshacer' : 'Marcar como realizada'
    return <li className={`agenda-card agenda-card--${state}`} key={`${item.reminderId}:${occurrenceKey(item)}`}>
      <div className="agenda-card-heading">
        <span className="tile-icon">{done ? <Check size={18} aria-hidden="true" /> : <CalendarDays size={18} aria-hidden="true" />}</span>
        <h3>{item.activity}</h3>
        <span className="agenda-status">{done ? 'Realizada' : state === 'future' ? 'Programada' : item.date < today ? 'Atrasada' : 'Pendiente'}</span>
      </div>
      <div className="agenda-meta"><span><Clock3 size={16} aria-hidden="true" />{occurrenceLabel(item, today)}</span>
        {reminder && <span>{frequencies[reminder.frequency]}</span>}
      </div>
      {state === 'future' ? <Button variant="secondary" disabled={busy} onClick={() => setEditing(item.reminderId)} aria-label={`Editar: ${item.activity}`}>Editar recordatorio</Button> :
        <Button variant={done ? 'secondary' : 'primary'} disabled={busy} aria-label={`${label}: ${item.activity}`}
          onClick={() => void run(() => actions.complete(item, !done), done ? 'Actividad pendiente de nuevo.' : 'Actividad realizada.')}>
          {!done && <Check size={17} aria-hidden="true" />}{label}
        </Button>}
    </li>
  }

  if (editing) {
    const existing = reminders.find(item => item.id === editing)
    return <section className="care-module">
      <ReminderForm initial={existing} today={today} busy={busy} back={() => { setEditing(undefined); setError('') }} onSubmit={input => void run(
        () => existing ? actions.edit(existing.id, input) : actions.create(input), 'Recordatorio guardado.', () => setEditing(undefined),
      )} />
      <ErrorMessage message={error} />
    </section>
  }

  const all = upcoming(reminders, today)
  const pending = all.filter(item => item.date <= today)
  const future = all.filter(item => item.date > today)
  const completed = reminders.flatMap(item => Object.values(item.done)).filter(item => (item.completedOn ?? item.date) === today)
    .sort((a, b) => occurrenceKey(a).localeCompare(occurrenceKey(b)))

  return <section className="care-module">
    <Button disabled={loading} onClick={() => { setEditing('new'); setError('') }}><Bell size={18} aria-hidden="true" />Nuevo recordatorio</Button>
    {loading && <p role="status">Cargando agenda…</p>}
    <ErrorMessage message={error || loadingError} />
    {status && <p className="field-note" role="status">{status}</p>}
    <section><h2>Pendientes de hoy</h2>{pending.length ? <ul className="agenda-list">{pending.map(item => agendaItem(item, 'pending'))}</ul> : <p className="field-note">No hay actividades pendientes.</p>}</section>
    <section><h2>Realizadas hoy</h2>{completed.length ? <ul className="agenda-list">{completed.map(item => agendaItem(item, 'done'))}</ul> : <p className="field-note">Aún no hay actividades realizadas.</p>}</section>
    {future.length > 0 && <section><h2>Próximas actividades</h2><ul className="agenda-list">{future.map(item => agendaItem(item, 'future'))}</ul></section>}
    {reminders.length > 0 && <details className="disclosure agenda-management" open={managing} onToggle={event => setManaging(event.currentTarget.open)}><summary>Administrar recordatorios</summary>
      {reminders.map(item => <div className="reminder-settings" key={item.id}>
        <div className="agenda-card-heading"><span className="tile-icon"><Bell size={18} aria-hidden="true" /></span><h3>{item.activity}</h3><span className="agenda-status">{item.active ? 'Activo' : 'En pausa'}</span></div>
        <div className="agenda-meta"><span><Clock3 size={16} aria-hidden="true" />{item.time}</span><span>{frequencies[item.frequency]}</span></div>
        {deleting === item.id ? <div className="reminder-controls">
          <p>¿Eliminar este recordatorio y su actividad registrada?</p>
          <Button disabled={busy} onClick={() => void run(() => actions.remove(item.id), 'Recordatorio eliminado.', () => setDeleting(undefined))}>Confirmar eliminación</Button>
          <Button variant="text" disabled={busy} onClick={() => setDeleting(undefined)}>Cancelar</Button>
        </div> : <div className="reminder-controls reminder-controls--actions">
          <Button variant="secondary" disabled={busy} aria-label={`Configurar: ${item.activity}`} onClick={() => setEditing(item.id)}>Editar</Button>
          <Button variant="secondary" disabled={busy} aria-label={`${item.active ? 'Pausar' : 'Activar'}: ${item.activity}`} onClick={() => void run(() => actions.toggle(item.id, !item.active), item.active ? 'Recordatorio en pausa.' : 'Recordatorio activo.')}>{item.active ? 'Pausar' : 'Activar'}</Button>
          <Button variant="text" disabled={busy} aria-label={`Eliminar: ${item.activity}`} onClick={() => setDeleting(item.id)}>Eliminar</Button>
        </div>}
      </div>)}
    </details>}
  </section>
}

export function Care({ local, view, setView, reminders, today, error, loading, actions }: {
  local: LocalProfile; view: CareView; setView: (view: CareView) => void
  reminders: Reminder[]; today: string; error: string; loading: boolean; actions: AgendaActions
}) {
  return <main className="screen subpage">
    <PageHeading title="Cuidados" subtitle={`Para ${local.profile.olderAdult.name}`} />
    <div className="module-tabs" aria-label="Secciones de Cuidados">
      <Button variant="secondary" aria-pressed={view === 'agenda'} onClick={() => setView('agenda')}>Agenda</Button>
      <Button variant="secondary" aria-pressed={view === 'library'} onClick={() => setView('library')}>Biblioteca</Button>
    </div>
    {view === 'agenda' ? <Agenda reminders={reminders} today={today} error={error} loading={loading} actions={actions} /> :
      <Library profile={local.profile} />}
  </main>
}
