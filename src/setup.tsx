import { useState } from 'react'
import { Camera, Check, HeartHandshake, ScanLine, BookOpen, History } from 'lucide-react'
import { priorities, readPhoto, type LocalProfile, type CareProfile, type Profile, type Priority } from './data'
import { healthOptions, profileSex, toggleHealthOption } from './health-profile'
import { AppHeader, Button, ErrorMessage, Field, Select, useScreenFocus } from './ui'

export const priorityIcons = { movilidad: HeartHandshake, piel: ScanLine, registros: History, aprendizaje: BookOpen }

const steps = [
  { title: 'Sobre ti', subtitle: 'Empecemos con tu perfil de cuidador.' },
  { title: '¿A quién cuidas?', subtitle: 'Con el nombre es suficiente para empezar.' },
  { title: 'Condiciones de salud', subtitle: 'Selecciona las opciones que correspondan.' },
  { title: 'Antecedentes y alergias', subtitle: 'Puedes completar estos datos más adelante.' },
  { title: 'Medicamentos y observaciones', subtitle: 'Añade información que quieras tener a mano.' },
  { title: 'Prioridades de cuidado', subtitle: 'Marca los temas que quieres tener a mano.' },
  { title: 'Accesibilidad', subtitle: 'Ajusta el texto y la lectura en voz alta.' },
]

type Props = {
  local: LocalProfile
  editStep?: number
  newPerson?: CareProfile
  onSave: (local: LocalProfile) => Promise<void>
  onExit: () => Promise<void> | void
}

export function Setup({ local, editStep, newPerson, onSave, onExit }: Props) {
  const [profile, setProfile] = useState({ ...local.profile, ...newPerson })
  const [step, setStep] = useState(newPerson ? 1 : editStep !== undefined ? editStep : local.setupVersion === 2 ? local.step : local.step >= 3 ? local.step + 2 : local.step)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [readingPhoto, setReadingPhoto] = useState(false)
  const editing = editStep !== undefined || Boolean(newPerson)
  const current = steps[step]
  const title = newPerson ? 'Añadir persona' : current.title
  const heading = useScreenFocus(title)

  function update<K extends keyof Profile>(key: K, value: Profile[K]) {
    setProfile(previous => ({ ...previous, [key]: value }))
  }

  function togglePriority(id: Priority) {
    update('priorities', profile.priorities.includes(id)
      ? profile.priorities.filter(priority => id !== priority)
      : [...profile.priorities, id])
  }

  async function move(direction: 'back' | 'next' | 'skip') {
    setError('')
    setBusy(true)
    try {
      if (direction === 'back' && editing) {
        await onExit()
        return
      }
      if (direction === 'next' && step < 2 && !(step === 0 ? profile.caregiver.name.trim() : profile.olderAdult.name.trim())) {
        setError('Escribe un nombre para continuar.')
        return
      }
      const next = direction === 'back' ? Math.max(step - 1, 0) : Math.min(step + 1, steps.length - 1)
      const complete = editing || (step === steps.length - 1 && direction !== 'back')
      let health = profile.health
      if (direction === 'skip' && step === 2) health = { ...health, conditionsSelected: local.profile.health.conditionsSelected, otherConditions: local.profile.health.otherConditions }
      if (direction === 'skip' && step === 3) health = { ...health, conditions: local.profile.health.conditions, allergies: local.profile.health.allergies }
      if (direction === 'skip' && step === 4) health = { ...health, medications: local.profile.health.medications, notes: local.profile.health.notes }
      const updatedProfile = {
        ...profile,
        health,
        ...(direction === 'skip' && step === 5 ? { priorities: local.profile.priorities } : {}),
        ...(direction === 'skip' && step === 6 ? { access: local.profile.access } : {}),
        caregiver: { ...profile.caregiver, name: profile.caregiver.name.trim() },
        olderAdult: { ...profile.olderAdult, name: profile.olderAdult.name.trim() },
      }
      await onSave({ ...local, profile: updatedProfile, step: next, completed: complete, setupVersion: 2 })
      setProfile(updatedProfile)
      if (!editing && direction === 'back' && step === 0) await onExit()
      if (!complete) setStep(next)
    } catch {
      setError('No pudimos guardar los cambios. Inténtalo de nuevo.')
    } finally {
      setBusy(false)
    }
  }

  const textSize = profile.access.largeText ? 'large-text' : ''

  return <main className={`setup screen ${textSize}`}>
    <AppHeader back={() => void move('back')} disabled={busy || readingPhoto} end={!editing && <span className="setup-caption">Paso {step + 1} de {steps.length}</span>} />
    {!editing && <div className="steps" role="progressbar" aria-label="Progreso de configuración" aria-valuemin={0} aria-valuemax={steps.length} aria-valuenow={step + 1}>
      {steps.map((item, index) => <span key={item.title} className={index <= step ? 'filled' : ''} />)}
    </div>}
    <form className="setup-form" onSubmit={event => { event.preventDefault(); void move('next') }}>
      <div className="setup-heading">
        <h1 ref={heading} tabIndex={-1}>{title}</h1>
        <p>{current.subtitle}</p>
      </div>
      <div className="form-fields">
        {step === 0 && <>
          <Field label="Tu nombre"><input value={profile.caregiver.name} onChange={event => update('caregiver', { ...profile.caregiver, name: event.target.value })} placeholder="Ej. Ana" required maxLength={60} autoComplete="given-name" /></Field>
          <Field label="Parentesco o relación" optional>
            <Select value={profile.caregiver.relationship} onChange={event => update('caregiver', { ...profile.caregiver, relationship: event.target.value })}>
              <option value="">Seleccionar</option>{['Hija o hijo', 'Pareja', 'Nieta o nieto', 'Otro familiar', 'Cuidador/a', 'Personal de enfermería', 'Otra relación'].map(value => <option key={value}>{value}</option>)}
            </Select>
          </Field>
        </>}
        {step === 1 && <>
          <div className="photo-control">
            <span className="photo-preview">{profile.olderAdult.photo ? <img src={profile.olderAdult.photo} alt="" /> : <Camera size={21} aria-hidden="true" />}</span>
            <label className="photo-select"><span>{readingPhoto ? 'Preparando foto…' : profile.olderAdult.photo ? 'Cambiar foto' : 'Añadir foto'}</span>
              <input type="file" accept="image/*" disabled={readingPhoto || busy} onChange={async event => {
                const file = event.target.files?.[0]
                if (!file) return
                event.target.value = ''
                setError('')
                setReadingPhoto(true)
                try {
                  const photo = await readPhoto(file)
                  setProfile(previous => ({ ...previous, olderAdult: { ...previous.olderAdult, photo } }))
                } catch {
                  setError('No pudimos abrir esa foto. Elige otra imagen.')
                } finally {
                  setReadingPhoto(false)
                }
              }} />
            </label>
            {profile.olderAdult.photo && <button type="button" className="link-button" disabled={readingPhoto} onClick={() => update('olderAdult', { ...profile.olderAdult, photo: undefined })}>Quitar</button>}
          </div>
          <Field label="Nombre completo"><input value={profile.olderAdult.name} onChange={event => update('olderAdult', { ...profile.olderAdult, name: event.target.value })} placeholder="Ej. Elena Ruiz" required maxLength={70} /></Field>
          <div className="field-grid">
            <Field label="Edad" optional><input type="number" inputMode="numeric" min="0" max="125" value={profile.olderAdult.age} onChange={event => update('olderAdult', { ...profile.olderAdult, age: event.target.value })} placeholder="Años" /></Field>
            <Field label="Sexo" optional>
              <Select value={profileSex(profile.olderAdult)} onChange={event => update('olderAdult', { ...profile.olderAdult, sex: event.target.value })}>
                <option value="">Seleccionar</option>{['Femenino', 'Masculino', 'Intersexual', 'Otro', 'Prefiero omitirlo'].map(value => <option key={value}>{value}</option>)}
                {profileSex(profile.olderAdult) === 'No binario' && <option value="No binario">No binario (registro anterior)</option>}
              </Select>
            </Field>
          </div>
          <Field label="Peso (kg)" optional><input type="number" inputMode="decimal" min="0.1" step="0.1" value={profile.olderAdult.weightKg ?? ''} onChange={event => update('olderAdult', { ...profile.olderAdult, weightKg: event.target.value })} placeholder="Ej. 65,5" /></Field>
        </>}
        {step === 2 && <>
          <div className="choices health-tiles">
            {healthOptions.map(([id, label]) => {
              const selected = profile.health.conditionsSelected ?? []
              const checked = selected.includes(id) || (id === 'mobility' && selected.includes('position'))
              return <button className="choice" type="button" key={id} aria-pressed={checked} onClick={() =>
                update('health', { ...profile.health, conditionsSelected: toggleHealthOption(selected, id) })}>
                <strong>{label}</strong><span className="choice-check">{checked && <Check size={14} aria-hidden="true" />}</span>
              </button>
            })}
          </div>
          {(profile.health.conditionsSelected ?? []).includes('other') && <Field label="Otras condiciones" optional><textarea rows={2} maxLength={700} value={profile.health.otherConditions ?? ''} onChange={event => update('health', { ...profile.health, otherConditions: event.target.value })} /></Field>}
        </>}
        {step === 3 && <>
          <Field label="Antecedentes médicos relevantes" optional><textarea rows={3} maxLength={700} value={profile.health.conditions} onChange={event => update('health', { ...profile.health, conditions: event.target.value })} /></Field>
          <Field label="Alergias conocidas" optional><textarea rows={2} maxLength={700} value={profile.health.allergies ?? ''} onChange={event => update('health', { ...profile.health, allergies: event.target.value })} /></Field>
        </>}
        {step === 4 && <>
          <Field label="Medicamentos actuales" optional><textarea rows={3} maxLength={700} value={profile.health.medications} onChange={event => update('health', { ...profile.health, medications: event.target.value })} /></Field>
          <Field label="Observaciones adicionales" optional><textarea rows={2} maxLength={700} value={profile.health.notes ?? ''} onChange={event => update('health', { ...profile.health, notes: event.target.value })} /></Field>
        </>}
        {step === 5 && <div className="choices">
          {priorities.map(({ id, label }) => {
            const ItemIcon = priorityIcons[id]
            const checked = profile.priorities.includes(id)
            return <button key={id} className="choice" type="button" aria-pressed={checked} onClick={() => togglePriority(id)}>
              <span className="tile-icon"><ItemIcon size={19} aria-hidden="true" /></span><strong>{label}</strong><span className="choice-check">{checked && <Check size={14} aria-hidden="true" />}</span>
            </button>
          })}
        </div>}
        {step === 6 && <>
          <div className="type-options" aria-label="Tamaño del texto">
            <button type="button" aria-pressed={!profile.access.largeText} onClick={() => update('access', { ...profile.access, largeText: false })}><b>Aa</b> Estándar</button>
            <button type="button" aria-pressed={profile.access.largeText} onClick={() => update('access', { ...profile.access, largeText: true })}><b>Aa</b> Grande</button>
          </div>
          <p className="reading-sample">Así se verá el texto en PielScan.</p>
          <label className="switch-row"><span><strong>Lectura en voz alta</strong><small>Para los contenidos compatibles</small></span><input type="checkbox" role="switch" checked={profile.access.readAloud} onChange={event => update('access', { ...profile.access, readAloud: event.target.checked })} /></label>
        </>}
        <ErrorMessage message={error} />
      </div>
      <div className="setup-actions">
        <Button disabled={busy || readingPhoto}>{newPerson ? 'Guardar perfil' : editing ? 'Guardar cambios' : step === 6 ? 'Ir a Inicio' : 'Continuar'}</Button>
        {!editing && step > 1 && <Button type="button" variant="text" disabled={busy} onClick={() => void move('skip')}>Omitir por ahora</Button>}
      </div>
    </form>
  </main>
}
