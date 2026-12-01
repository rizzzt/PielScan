import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  ArrowUpRight, CalendarDays, ClipboardList, Heart,
  History, House, ScanLine, UserRound,
} from 'lucide-react'
import { addObservation, blankCareProfile, changeCareProfile, changeObservation, closeLocalProfile, createReminder, getActiveProfile, listLocalProfiles, listObservations, listReminders, openLocalProfile, personId, priorities, resetLocalData, saveLocalProfile, updateReminder, type LocalProfile, type CareProfile } from './data'
import { Care, type CareView } from './care'
import { Community, CommunityPreview } from './community'
import { CaregiverProfile, People, SettingsPage } from './settings'
import { localDate, occurrenceLabel, upcoming, type Reminder, type ReminderInput } from './reminders'
import { RecordDetail, RecordHistory, RecordRow, ScanFlow, type Filters } from './records'
import type { Observation, ObservationInput } from './observations'
import { Setup, priorityIcons } from './setup'
import { AppHeader, Brand, Button, ErrorMessage, Row, useScreenFocus } from './ui'
import '@fontsource-variable/plus-jakarta-sans/wght.css'
import './styles.css'

type Tab = 'inicio' | 'historial' | 'cuidados' | 'perfil'
type ProfileChoices = Awaited<ReturnType<typeof listLocalProfiles>>

const tabs = [
  { id: 'inicio', label: 'Inicio', Icon: House },
  { id: 'historial', label: 'Historial', Icon: History },
  { id: 'scan', label: 'Escanear', Icon: ScanLine },
  { id: 'cuidados', label: 'Cuidados', Icon: Heart },
  { id: 'perfil', label: 'Perfil', Icon: UserRound },
] as const

function Welcome({ profiles, open, error, busy }: { profiles: ProfileChoices; open: (id?: string) => void; error: string; busy: boolean }) {
  return <main className="welcome">
    <div className="welcome-photo">
      <img src="/cuidado.jpg" alt="Ilustración de una mujer mayor junto a su cuidadora" />
      <Brand />
    </div>
    <div className="welcome-content">
      <div className="welcome-title">
        <h1>Cuidado más fácil, <em>un adulto mayor más protegido.</em></h1>
        <p>Organiza el cuidado de la piel de la persona que acompañas, día a día.</p>
      </div>
      <div className="welcome-actions">
        {profiles.length > 0 && <section className="welcome-profiles" aria-label="Perfiles en este navegador">
          <h2>Perfiles en este navegador</h2>
          {profiles.map(profile => <Row key={profile.id} icon={UserRound}
            title={profile.caregiver || 'Perfil sin nombre'}
            detail={profile.example ? 'Perfil de ejemplo' : !profile.completed ? 'Continuar configuración' : profile.person}
            onClick={() => open(profile.id)} disabled={busy} />)}
        </section>}
        <Button onClick={() => open()} disabled={busy}>Crear perfil</Button>
        {!profiles.some(profile => profile.example) && <Button variant="text" onClick={() => open('ejemplo')} disabled={busy}>Ver un perfil de ejemplo</Button>}
        <p className="field-note">Tus datos se guardan solo en este navegador.</p>
        <ErrorMessage message={error} />
      </div>
    </div>
  </main>
}

function initials(name: string) {
  return name.trim().split(/\s+/).slice(0, 2).map(part => part[0]?.toUpperCase()).join('')
}

function Home({ local, onTab, onScan, latest, openRecord, recordStatus, reminders, today, openCare, openPeople, openCommunity }: {
  local: LocalProfile; onTab: (tab: Tab) => void; onScan: () => void
  latest?: Observation; openRecord: (id: string) => void; recordStatus: string
  reminders: Reminder[]; today: string; openCare: (view: CareView) => void; openPeople: () => void
  openCommunity: (postId?: string) => void
}) {
  const { caregiver, olderAdult, priorities: selected } = local.profile
  const greeting = `Hola, ${caregiver.name.split(' ')[0]}`
  const heading = useScreenFocus(greeting)
  const photo = olderAdult.photo
  const date = new Intl.DateTimeFormat('es', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date())
  const next = upcoming(reminders, today).slice(0, 1)
  return <main className="screen home-screen">
    <header><AppHeader end={<button type="button" className="caregiver-avatar" onClick={() => onTab('perfil')} aria-label="Abrir perfil del cuidador">{initials(caregiver.name)}</button>} /></header>
    <section className="greeting"><p className="date"><CalendarDays size={15} aria-hidden="true" /><span>{date}</span></p><h1 ref={heading} tabIndex={-1}>{greeting}</h1></section>
    <section className="person-card" aria-label="Persona a tu cuidado">
      <div className="person-copy"><p>Persona a tu cuidado</p><h2>{olderAdult.name}</h2><button type="button" onClick={openPeople}>Cambiar persona <ArrowUpRight size={16} aria-hidden="true" /></button></div>
      <div className="person-portrait" aria-hidden="true">{photo ? <img src={photo} alt="" /> : <span>{initials(olderAdult.name)}</span>}</div>
    </section>
    <section className="home-section">
      <div className="section-heading"><h2>Próximos cuidados</h2><button className="link-button" onClick={() => openCare('agenda')}>Ver agenda</button></div>
      {next.length === 0 ? <Row icon={CalendarDays} title="Organiza tus recordatorios" detail="Añade una actividad a la agenda." onClick={() => openCare('agenda')} /> :
        next.map(item => <Row key={item.reminderId} icon={CalendarDays} title={item.activity} detail={occurrenceLabel(item, today)} onClick={() => openCare('agenda')} />)}
    </section>
    <section className="home-section home-records">
      <div className="section-heading"><h2>Última observación</h2></div>
      {recordStatus ? <p className="field-note" role="status">{recordStatus}</p> : latest ?
        <RecordRow record={latest} open={() => openRecord(latest.id)} /> :
        <Row icon={ScanLine} title="Registrar una observación" detail="Toma una foto o elige una imagen." onClick={onScan} />}
    </section>
    <CommunityPreview open={openCommunity} />
    <details className="home-section home-priorities">
      <summary>Tus prioridades</summary>
      {selected.length === 0 ? <Row icon={ClipboardList} title="Elige tus prioridades" detail="Configúralas desde Perfil." onClick={() => onTab('perfil')} /> :
        selected.map(id => {
          const item = priorities.find(item => item.id === id)!
          return <Row key={id} icon={priorityIcons[id]} title={item.label} detail={id === 'registros' ? 'Consultar historial' : 'Consultar biblioteca'} onClick={() => id === 'registros' ? onTab('historial') : openCare('library')} />
        })}
      {selected.length > 0 && <Button variant="text" onClick={() => onTab('perfil')}>Ir a Perfil</Button>}
    </details>
  </main>
}

function Navigation({ active, onTab, onScan }: { active: Tab; onTab: (tab: Tab) => void; onScan: () => void }) {
  return <nav aria-label="Navegación principal" className="bottom-nav">
    {tabs.map(({ id, label, Icon }) => <button type="button" key={id} className={id === 'scan' ? 'nav-scan' : ''} aria-current={active === id ? 'page' : undefined} onClick={() => id === 'scan' ? onScan() : onTab(id)}>
      <span><Icon size={id === 'scan' ? 25 : 21} strokeWidth={active === id ? 2.4 : 1.9} aria-hidden="true" /></span>{label}
    </button>)}
  </nav>
}

function App() {
  const [local, setLocalProfile] = useState<LocalProfile>()
  const [loading, setLoading] = useState(true)
  const [profiles, setProfiles] = useState<ProfileChoices>([])
  const [tab, setTab] = useState<Tab>('inicio')
  const [edit, setEdit] = useState<number>()
  const [newPerson, setNewPerson] = useState<CareProfile>()
  const [scan, setScan] = useState(false)
  const [page, setPage] = useState<'people' | 'settings' | 'community'>()
  const [communityPost, setCommunityPost] = useState<string>()
  const [careView, setCareView] = useState<CareView>('agenda')
  const [today, setToday] = useState(() => localDate())
  const [reminders, setReminders] = useState<Reminder[]>([])
  const [remindersLoading, setRemindersLoading] = useState(true)
  const [remindersError, setRemindersError] = useState('')
  const [records, setRecords] = useState<Observation[]>([])
  const [recordId, setRecordId] = useState<string>()
  const [filters, setFilters] = useState<Filters>({ scenario: '' })
  const [recordsLoading, setRecordsLoading] = useState(true)
  const [recordsError, setRecordsError] = useState('')
  const activeRecord = records.find(record => record.id === recordId)
  const profileRef = useRef(local)
  profileRef.current = local
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const scroll = useRef<HTMLDivElement>(null)
  const isSetup = Boolean(local && (!local.completed || edit !== undefined || newPerson))
  useEffect(() => {
    const blocked = () => setError('Cierra las otras pestañas de PielScan para actualizar tus perfiles.')
    window.addEventListener('pielscan:storage-blocked', blocked)
    Promise.all([getActiveProfile(), listLocalProfiles()]).then(([active, items]) => {
      setLocalProfile(active)
      setProfiles(items)
      setError('')
    }).catch(() => setError('No pudimos abrir el almacenamiento de este navegador.')).finally(() => setLoading(false))
    return () => window.removeEventListener('pielscan:storage-blocked', blocked)
  }, [])
  useEffect(() => { scroll.current?.scrollTo(0, 0) }, [local?.id, tab, edit, scan, isSetup, recordId, page, careView])
  useEffect(() => {
    const refresh = () => setToday(localDate())
    const timer = window.setInterval(refresh, 30_000)
    window.addEventListener('focus', refresh)
    return () => { window.clearInterval(timer); window.removeEventListener('focus', refresh) }
  }, [])
  useEffect(() => {
    const current = profileRef.current
    if (!current?.completed) return
    let cancelled = false
    setRecordsLoading(true)
    setRecordsError('')
    setRemindersLoading(true)
    setRemindersError('')
    listReminders(current).then(items => {
      if (!cancelled) setReminders(items)
    }).catch(() => {
      if (!cancelled) setRemindersError('No se pudo cargar la agenda.')
    }).finally(() => {
      if (!cancelled) setRemindersLoading(false)
    })
    listObservations(current).then(items => {
      if (!cancelled) setRecords(items)
    }).catch(() => {
      if (!cancelled) setRecordsError('No se pudo cargar el historial.')
    }).finally(() => {
      if (!cancelled) setRecordsLoading(false)
    })
    return () => { cancelled = true }
  }, [local?.id, local?.completed, local?.profile.olderAdult.id])

  function clearPersonViews() {
    setRecords([])
    setReminders([])
    setRemindersLoading(true)
    setRemindersError('')
    setRecordsLoading(true)
    setRecordsError('')
    setCareView('agenda')
    setRecordId(undefined)
    setFilters({ scenario: '' })
    setScan(false)
  }

  function clearProfileViews() {
    clearPersonViews()
    setEdit(undefined)
    setNewPerson(undefined)
    setPage(undefined)
    setTab('inicio')
  }

  async function chooseAnotherProfile() {
    setError('')
    try {
      if (local && !local.completed && local.step === 0 && !local.profile.caregiver.name) {
        await resetLocalData(local.id, true)
      } else {
        await closeLocalProfile()
      }
      setProfiles(await listLocalProfiles())
      clearProfileViews()
      setLocalProfile(undefined)
    } catch {
      setError('No pudimos cambiar de perfil. Inténtalo de nuevo.')
    }
  }

  async function save(value: LocalProfile) {
    await saveLocalProfile(value)
    setLocalProfile(value)
    if (value.completed) setEdit(undefined)
  }

  async function updatePerson(change: Parameters<typeof changeCareProfile>[1]) {
    if (!local) return
    const next = await changeCareProfile(local.id, change)
    if (personId(next.profile.olderAdult) !== personId(local.profile.olderAdult)) clearPersonViews()
    setLocalProfile(next)
    if ('add' in change) setNewPerson(undefined)
    if ('select' in change || !next.completed) { setPage(undefined); setTab('inicio') }
  }

  async function resetData(remove: boolean) {
    if (!local) return
    const next = await resetLocalData(local.id, remove)
    if (!next) setProfiles(await listLocalProfiles())
    clearProfileViews()
    setLocalProfile(next)
  }

  function quitSetup() {
    if (newPerson) setNewPerson(undefined)
    else if (edit !== undefined) setEdit(undefined)
    else return chooseAnotherProfile()
  }

  async function selectProfile(id?: string) {
    setError('')
    setBusy(true)
    try {
      const selected = await openLocalProfile(id)
      clearProfileViews()
      setLocalProfile(selected)
    } catch { setError('No pudimos abrir el perfil. Inténtalo de nuevo.') }
    finally { setBusy(false) }
  }

  async function saveRecord(input: ObservationInput) {
    if (!local) return
    const record = await addObservation(local, input)
    setRecords(items => [record, ...items.filter(item => item.id !== record.id)])
    setScan(false)
    setTab('historial')
    setFilters({ scenario: '' })
    setRecordId(record.id)
  }

  async function modifyRecord(input?: ObservationInput) {
    if (!local || !activeRecord) return
    const updated = await changeObservation(local, activeRecord.id, input)
    setRecords(items => updated ? items.map(item => item.id === updated.id ? updated : item) : items.filter(item => item.id !== activeRecord.id))
    if (!updated) setRecordId(undefined)
  }

  async function addReminder(input: ReminderInput) {
    if (!local) return
    const reminder = await createReminder(local, input)
    setReminders(items => [reminder, ...items])
  }

  async function changeReminder(id: string, change: Parameters<typeof updateReminder>[2]) {
    if (!local) return
    const updated = await updateReminder(local, id, change)
    setReminders(items => updated ? items.map(item => item.id === id ? updated : item) : items.filter(item => item.id !== id))
  }

  function openCare(view: CareView) {
    setCareView(view)
    setTab('cuidados')
  }

  function openCommunity(postId?: string) {
    setCommunityPost(postId)
    setPage('community')
  }

  const startScan = () => setScan(true)
  const adultName = local?.profile.olderAdult.name ?? ''
  const audio = Boolean(local?.profile.access.readAloud)
  return <div className={`app-shell ${!isSetup && local?.profile.access.largeText ? 'large-text' : ''}`}>
    <div className="app-scroll" ref={scroll}>
      {loading ? <main className="loading"><Brand />{error ? <ErrorMessage message={error} /> : <p role="status">Abriendo PielScan…</p>}</main> :
        !local ? <Welcome profiles={profiles} open={id => void selectProfile(id)} error={error} busy={busy} /> :
          isSetup ? <Setup local={local} editStep={edit} newPerson={newPerson} onSave={newPerson ? value => updatePerson({ add: { olderAdult: value.profile.olderAdult, health: value.profile.health, priorities: value.profile.priorities } }) : save} onExit={quitSetup} /> :
          scan ? <ScanFlow name={adultName} audio={audio} onBack={() => setScan(false)} onSave={saveRecord} /> :
          activeRecord ? <RecordDetail key={activeRecord.id} record={activeRecord} name={adultName} audio={audio} back={() => setRecordId(undefined)} update={modifyRecord} remove={modifyRecord} /> :
          page === 'community' ? <Community ownerId={local.id} initialPost={communityPost} back={() => setPage(undefined)} /> :
          page === 'people' ? <People local={local} back={() => setPage(undefined)} add={() => setNewPerson(blankCareProfile())} edit={() => setEdit(1)} select={id => updatePerson({ select: id })} remove={id => updatePerson({ remove: id })} /> :
          page === 'settings' ? <SettingsPage audio={audio} back={() => setPage(undefined)} editPreferences={() => setEdit(6)} reset={resetData} /> :
          tab === 'inicio' ? <Home local={local} onTab={setTab} onScan={startScan} latest={records[0]} openRecord={setRecordId} recordStatus={recordsLoading ? 'Cargando registros…' : recordsError} reminders={reminders} today={today} openCare={openCare} openPeople={() => setPage('people')} openCommunity={openCommunity} /> :
          tab === 'historial' ? <RecordHistory name={adultName} records={records} filters={filters} changeFilters={setFilters} open={setRecordId} scan={startScan} error={recordsError} loading={recordsLoading} /> :
          tab === 'cuidados' ? <Care local={local} view={careView} setView={setCareView} reminders={reminders} today={today} error={remindersError} loading={remindersLoading} actions={{
            create: addReminder,
            edit: (id, input) => changeReminder(id, { input }),
            toggle: (id, active) => changeReminder(id, { active }),
            complete: (item, completed) => changeReminder(item.reminderId, { item, completed }),
            remove: id => changeReminder(id, { remove: true }),
          }} /> :
          <CaregiverProfile local={local} onEdit={setEdit} onChooseProfile={() => void chooseAnotherProfile()} open={view => view === 'community' ? openCommunity() : setPage(view)} error={error} />}
    </div>
    {local?.completed && !isSetup && !scan && !activeRecord && !page && <Navigation active={tab} onTab={setTab} onScan={startScan} />}
  </div>
}

createRoot(document.getElementById('root')!).render(<App />)

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      console.warn('No se pudo preparar el acceso sin conexión a PielScan.')
    })
  }, { once: true })
}
