import { useState } from 'react'
import { Accessibility, ClipboardList, FileText, HeartHandshake, MessageCircle, Pill, Plus, Settings, UserRound, UsersRound } from 'lucide-react'
import { ReadAloud, SignResources } from './access'
import { peopleFor, personId, type LocalProfile, type CareProfile } from './data'
import { Button, ErrorMessage, PageHeading, Row } from './ui'

const termsCopy = [
  'Los resultados y las alertas del escáner son simulados. Si observas un cambio que te preocupa, consulta al equipo de salud.',
  'Los perfiles, las fotos y las observaciones se guardan en este navegador. Cualquiera con acceso al navegador puede abrirlos. Puedes borrar tus datos desde Configuración.',
  'La comunidad muestra conversaciones de ejemplo. Tus aportes se quedan en este navegador. Al compartir, solo se incluye un texto educativo sobre el escenario simulado.',
]

function Terms({ audio }: { audio: boolean }) {
  return <div className="module-detail">
    {termsCopy.map(line => <p key={line}>{line}</p>)}
    {audio && <ReadAloud text={termsCopy.join(' ')} label="Escuchar términos" />}
  </div>
}

export function CaregiverProfile({ local, onEdit, onChooseProfile, open, error }: {
  local: LocalProfile; onEdit: (step: number) => void; onChooseProfile: () => void
  open: (page: 'people' | 'settings' | 'community') => void; error: string
}) {
  const { caregiver, olderAdult } = local.profile
  return <main className="screen subpage">
    <PageHeading title="Perfil" />
    <section className="profile-section"><h2>Tu perfil de cuidador</h2><Row icon={HeartHandshake} title={caregiver.name} detail={caregiver.relationship || 'Editar datos del cuidador'} onClick={() => onEdit(0)} /></section>
    <section className="profile-section"><h2>Persona activa</h2>
      <Row icon={UserRound} title="Datos personales" detail={[olderAdult.name, olderAdult.age && `${olderAdult.age} años`, olderAdult.weightKg && `${olderAdult.weightKg} kg`].filter(Boolean).join(' · ')} onClick={() => onEdit(1)} />
      <Row icon={UsersRound} title="Personas a tu cuidado" detail="Añadir o cambiar de persona" onClick={() => open('people')} />
      <Row icon={Pill} title="Condiciones de salud" onClick={() => onEdit(2)} />
      <Row icon={Pill} title="Antecedentes y alergias" onClick={() => onEdit(3)} />
      <Row icon={Pill} title="Medicamentos y observaciones" onClick={() => onEdit(4)} />
      <Row icon={ClipboardList} title="Necesidades y prioridades de cuidado" onClick={() => onEdit(5)} />
    </section>
    <section className="profile-section"><h2>Preferencias y recursos</h2>
      <Row icon={Accessibility} title="Accesibilidad" onClick={() => onEdit(6)} />
      <Row icon={MessageCircle} title="Comunidad de cuidadores" detail="Consultas y experiencias de cuidado" onClick={() => open('community')} />
      <Row icon={Settings} title="Configuración" detail="Términos y datos locales" onClick={() => open('settings')} />
    </section>
    <Button variant="secondary" onClick={onChooseProfile}>Cerrar sesión</Button>
    <ErrorMessage message={error} />
  </main>
}

export function People({ local, back, add, edit, select, remove }: {
  local: LocalProfile; back: () => void; add: () => void; edit: () => void
  select: (id: string) => Promise<void>; remove: (id: string) => Promise<void>
}) {
  const [confirm, setConfirm] = useState<CareProfile>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const people = peopleFor(local)
  const active = personId(local.profile.olderAdult)
  async function run(action: () => Promise<void>) {
    if (busy) return
    setError('')
    setBusy(true)
    try { await action(); setConfirm(undefined) }
    catch (error) { setError(error instanceof Error ? error.message : 'No se pudo guardar el cambio.') }
    finally { setBusy(false) }
  }
  return <main className="screen records-screen">
    <PageHeading title="Personas a tu cuidado" subtitle="Elige a la persona que vas a cuidar." back={back} disabled={busy} />
    <ErrorMessage message={error} />
    {confirm ? <section className="share-summary">
      <h2>¿Eliminar a {confirm.olderAdult.name}?</h2>
      <p>Se borrarán su perfil, sus fotografías, sus observaciones y sus recordatorios de este navegador.</p>
      {people.length === 1 && <p>Después podrás configurar otro perfil.</p>}
      <Button disabled={busy} onClick={() => void run(() => remove(personId(confirm.olderAdult)))}>Confirmar eliminación</Button>
      <Button variant="text" disabled={busy} onClick={() => setConfirm(undefined)}>Cancelar</Button>
    </section> : <>
      {people.map(person => {
        const { olderAdult } = person
        const id = personId(olderAdult)
        const selected = active === id
        return <section className="managed-person" key={id}>
          <div className="managed-person-line">
            {olderAdult.photo ? <img className="record-thumb" src={olderAdult.photo} alt="" /> : <span className="tile-icon"><UserRound size={20} aria-hidden="true" /></span>}
            <div className="row-copy"><h2>{olderAdult.name}</h2><small>{[selected ? 'Perfil activo' : '', olderAdult.age ? `${olderAdult.age} años` : ''].filter(Boolean).join(' · ')}</small></div>
          </div>
          <div className="managed-person-actions">
            <button className="link-button" disabled={busy} onClick={selected ? edit : () => void run(() => select(id))}>{selected ? 'Editar perfil activo' : `Seleccionar a ${olderAdult.name}`}</button>
            <button className="link-button" aria-label={`Eliminar a ${olderAdult.name}`} disabled={busy} onClick={() => setConfirm(person)}>Eliminar</button>
          </div>
        </section>
      })}
      <Button onClick={add} disabled={busy}><Plus size={18} aria-hidden="true" />Añadir persona</Button>
    </>}
  </main>
}

export function SettingsPage({ audio, back, editPreferences, reset }: {
  audio: boolean; back: () => void; editPreferences: () => void; reset: (remove: boolean) => Promise<void>
}) {
  const [view, setView] = useState<'terms' | 'reset' | 'remove'>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const deleting = view === 'remove'
  async function execute() {
    if (busy) return
    setBusy(true)
    setError('')
    try { await reset(deleting) }
    catch { setError('No se pudo completar la acción. Inténtalo de nuevo.') }
    finally { setBusy(false) }
  }
  return <main className="screen records-screen">
    <PageHeading title={view === 'terms' ? 'Términos y condiciones' : 'Configuración'} disabled={busy} back={view ? () => { setView(undefined); setError('') } : back} />
    {view === 'terms' ? <Terms audio={audio} /> : view ? <section className="share-summary">
      <h2>{deleting ? '¿Eliminar este perfil de cuidador?' : '¿Restablecer los datos?'}</h2>
      <p>Se borrarán las personas a tu cuidado, sus fotos, sus observaciones, sus recordatorios y la actividad de este perfil en Comunidad.</p>
      <p>{deleting ? 'Volverás a la lista de perfiles del navegador.' : 'Volverás a la configuración inicial de este perfil.'}</p>
      <ErrorMessage message={error} />
      <Button disabled={busy} onClick={() => void execute()}>{deleting ? 'Confirmar eliminación del perfil' : 'Confirmar restablecimiento'}</Button>
      <Button variant="text" disabled={busy} onClick={() => { setView(undefined); setError('') }}>Cancelar</Button>
    </section> : <>
      <Row icon={Accessibility} title="Preferencias de accesibilidad" onClick={editPreferences} />
      <Row icon={FileText} title="Términos y condiciones" onClick={() => setView('terms')} />
      <details className="disclosure"><summary>Lengua de señas</summary><SignResources /></details>
      <section className="module-detail">
        <h2>Datos locales</h2><p className="field-note">Estas acciones afectan solo al perfil de cuidador seleccionado.</p>
        <Button variant="secondary" onClick={() => setView('reset')}>Restablecer datos del perfil</Button>
        <Button variant="text" onClick={() => setView('remove')}>Eliminar perfil y datos</Button>
      </section>
    </>}
  </main>
}
