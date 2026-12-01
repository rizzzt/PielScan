import { useEffect, useState, type ReactNode } from 'react'
import { ChevronRight, History, Share2, TriangleAlert } from 'lucide-react'
import { Capture } from './capture'
import { ReadAloud } from './access'
import { alarms, changes, assess, recordDate, scenarios, type Observation, type ObservationInput, type Scenario } from './observations'
import { createVisualAnalyzer, visualLabels, type VisualResult } from './visual-analysis'
import { Button, ErrorMessage, Field, PageHeading, Select } from './ui'

function RecordScreen({ title, name, back, children }: { title: string; name: string; back: () => void; children: ReactNode }) {
  return <main className="screen records-screen">
    <PageHeading title={title} subtitle={name} back={back} />
    {children}
  </main>
}

function ObservationFields({ value, onChange, guided }: {
  guided?: boolean
  value: { scenario: Scenario | ''; note: string }
  onChange: (value: { scenario: Scenario | ''; note: string }) => void
}) {
  return <>
    {!guided && <Field label="Escenario simulado"><Select required value={value.scenario} onChange={event => onChange({ ...value, scenario: event.target.value as Scenario | '' })}>
      <option value="">Elige un escenario</option>
      {Object.entries(scenarios).filter(([id]) => ['habitual','observar','critico'].includes(id)).map(([id, scenario]) => <option key={id} value={id}>{scenario.title}</option>)}
    </Select></Field>}
    <details className="disclosure" open={Boolean(value.note)}>
      <summary>{value.note ? 'Nota de la observación' : 'Añadir una nota'}</summary>
      <Field label="Nota" optional><textarea rows={3} value={value.note} maxLength={1200} onChange={event => onChange({ ...value, note: event.target.value })} placeholder="¿Qué quieres recordar?" /></Field>
    </details>
  </>
}

function ResultBody({ record, audio }: { record: ObservationInput; audio: boolean }) {
  const scenario = scenarios[record.scenario]
  const critical = record.scenario === 'critico'
  if (record.signs) return <>
    <img className="observation-photo" src={record.photo} alt="Fotografía de la observación" />
    {record.visual && <section className="result-guidance">
      <h2>Análisis visual experimental</h2>
      <p><strong>{visualLabels[record.visual]}</strong></p>
      <p>Modelo entrenado con fotos de pies y piernas. El resultado no descarta lesiones.</p>
    </section>}
    <section className={'result-panel '+(record.scenario==='urgente'?'result-panel--critical':'')}><h2>{scenario.title}</h2><p>{scenario.guidance}</p>{record.scenario==='urgente' && <Assistance/>}</section>
    <h2>Lo que observaste</h2><p>{record.signs.join(' · ') || 'Sin respuesta'}</p><p>La orientación se basa en tus respuestas. La fotografía no permite descartar lesiones.</p>
    {audio && <ReadAloud text={scenario.guidance} label="Escuchar orientación"/>}
  </>
  return <>
    <img className="observation-photo" src={record.photo} alt={`Foto del registro de ${(record.zone ?? 'piel').toLowerCase()}`} />
    <section className={`result-panel ${critical ? 'result-panel--critical' : ''}`}>
      {critical && <p className="result-label"><TriangleAlert size={17} aria-hidden="true" />Alerta crítica simulada</p>}
      <h2>{scenario.title}</h2><p>{scenario.description}</p>
    </section>
    <section className="result-guidance">
      <h2>Orientación educativa</h2><p>Elegiste este escenario. La foto queda como referencia de tu observación.</p>
      <p>{scenario.guidance}</p>
      {audio && <ReadAloud text={`Resultado simulado. ${scenario.title}. El escenario se eligió manualmente. ${scenario.guidance}`} label="Escuchar orientación" />}
      {critical && <details className="capture-help"><summary>Ver opciones de asistencia</summary><p>Para una observación real, consulta al profesional o al equipo responsable del cuidado. Si hay una emergencia, llama al número local de emergencias.</p></details>}
      <a href="https://medlineplus.gov/spanish/ency/patientinstructions/000147.htm" target="_blank" rel="noreferrer">Prevención de lesiones por presión · MedlinePlus</a>
    </section>
  </>
}

function Assistance(){return <div className="assist"><a href="tel:106">Emergencias en Perú · SAMU 106</a><a href="tel:113">Orientación sanitaria · 113</a><a href="https://www.google.com/maps/search/centro+de+salud/" target="_blank" rel="noreferrer">Buscar centros de salud</a></div>}

export function ScanFlow({ name, onBack, onSave, audio }: { name: string; onBack: () => void; onSave: (record: ObservationInput) => Promise<void>; audio: boolean }) {
  const [step, setStep] = useState<'capture' | 'review' | 'analysis' | 'guide' | 'result'>('capture')
  const [photo, setPhoto] = useState('')
  const [visual, setVisual] = useState<VisualResult>('unavailable')
  const [signs, setSigns] = useState<string[]>([])
  const [note, setNote] = useState('')
  const [capturedAt, setTime] = useState(Date.now)
  const [sharing, setSharing] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const record: ObservationInput = { signs, note: note.trim(), photo, capturedAt, scenario: assess(signs), visual }

  useEffect(() => {
    if (step !== 'analysis') return
    const analyzer = createVisualAnalyzer()
    let cancelled = false
    void analyzer.analyze(photo).then(result => {
      if (cancelled) return
      setVisual(result)
      setStep('guide')
    })
    return () => {
      cancelled = true
      analyzer.dispose()
    }
  }, [step, photo])

  function toggleSign(sign: string) {
    setSigns(previous => {
      if (previous.includes(sign)) return previous.filter(item => item !== sign)
      if (sign === 'Ningún cambio observado') return [sign]
      return [...previous.filter(item => item !== 'Ningún cambio observado'), sign]
    })
  }

  async function save() {
    if (busy) return
    setError('')
    setBusy(true)
    try { await onSave(record) }
    catch { setError('No se pudo guardar el registro. La foto sigue aquí. Inténtalo de nuevo.') }
    finally { setBusy(false) }
  }

  if (step === 'capture') return <Capture audio={audio} onBack={onBack} onPhoto={value => {
    setTime(Date.now())
    setPhoto(value)
    setSigns([])
    setNote('')
    setSharing(false)
    setStep('review')
  }} />

  if (step === 'review') return <RecordScreen title="Confirmar fotografía" name={name} back={() => setStep('capture')}>
    <img className="observation-photo" src={photo} alt="Vista previa de la fotografía" />
    <Button onClick={() => setStep('analysis')}>Usar fotografía</Button>
    <Button variant="secondary" onClick={() => setStep('capture')}>Repetir foto</Button>
  </RecordScreen>

  if (step === 'analysis') return <RecordScreen title="Análisis visual" name={name} back={() => setStep('review')}>
    <img className="observation-photo" src={photo} alt="" />
    <p role="status">Revisando la imagen en este dispositivo…</p>
  </RecordScreen>

  if (step === 'guide') return <RecordScreen title="¿Qué has observado?" name={name} back={() => setStep('review')}>
    <p>Revisa cómo está la piel y cómo se siente la persona. Marca lo que corresponda.</p>
    {[
      { title: 'Signos de alarma', options: alarms },
      { title: 'Otros cambios', options: [...changes, 'Ningún cambio observado', 'No estoy seguro'] },
    ].map(group => <fieldset key={group.title}>
      <legend>{group.title}</legend>
      {group.options.map(sign => <label className="sign-choice" key={sign}>
        <input type="checkbox" checked={signs.includes(sign)} disabled={sign === 'Ningún cambio observado' && alarms.some(alarm => signs.includes(alarm))} onChange={() => toggleSign(sign)} />{sign}
      </label>)}
    </fieldset>)}
    {record.scenario === 'urgente' && <section className="result-panel result-panel--critical">
      <h2>Busca atención sin demora</h2><Assistance />
    </section>}
    <Button disabled={!signs.length} onClick={() => setStep('result')}>Ver orientación</Button>
  </RecordScreen>

  return <RecordScreen title="Orientación de cuidado" name={recordDate(capturedAt)} back={() => { if (!busy) setStep('guide') }}>
    <ResultBody record={record} audio={audio}/>
    <Field label="Nota adicional" optional><textarea value={note} maxLength={1200} onChange={e=>setNote(e.target.value)}/></Field>
    {sharing?<GuidedShare record={record} close={()=>setSharing(false)}/>:<Button variant="secondary" onClick={()=>setSharing(true)}>Compartir ficha</Button>}
    <ErrorMessage message={error} />
    <Button onClick={() => void save()} disabled={busy}>{busy ? 'Guardando…' : 'Guardar en historial'}</Button>
  </RecordScreen>
}

export function RecordRow({ record, open }: { record: Observation; open: () => void }) {
  return <button type="button" className="row" onClick={open}>
    <img className="record-thumb" src={record.photo} alt="" />
    <span className="row-copy"><strong>{record.zone ?? 'Observación de piel'}</strong><small>{recordDate(record.capturedAt ?? record.createdAt)}</small><small>{scenarios[record.scenario].title}{record.signs ? '' : ' · Simulado'}</small></span>
    <ChevronRight size={18} className="row-chevron" aria-hidden="true" />
  </button>
}

export type Filters = { scenario: string }

export function RecordHistory({ name, records, filters, changeFilters, open, scan, error, loading }: {
  name: string; records: Observation[]; filters: Filters; changeFilters: (filters: Filters) => void
  open: (id: string) => void; scan: () => void; error: string; loading: boolean
}) {
  const visible = records.filter(record => (!filters.scenario || record.scenario === filters.scenario))
  return <main className="screen subpage">
    <PageHeading title="Historial" subtitle={`Observaciones de ${name}`} />
    {error ? <ErrorMessage message={error} /> : loading ? <p className="subtitle" role="status">Cargando registros…</p> : records.length === 0 ?
      <div className="empty-state"><span className="step-icon"><History size={25} aria-hidden="true" /></span><h2>Aún no hay observaciones</h2><Button onClick={scan}>Registrar una observación</Button></div> :
      <>
        <details className="disclosure record-filter-panel" open={Boolean(filters.scenario)}>
        <summary>{filters.scenario ? 'Filtros activos' : 'Filtrar observaciones'}</summary>
        <div className="record-filters record-grid">
          <Field label="Orientación"><Select value={filters.scenario} onChange={event => changeFilters({ ...filters, scenario: event.target.value })}>
            <option value="">Todos</option>{Object.entries(scenarios).map(([id, scenario]) => <option key={id} value={id}>{scenario.title}</option>)}
          </Select></Field>
        </div>
        </details>
        {visible.length ? visible.map(record => <RecordRow key={record.id} record={record} open={() => open(record.id)} />) :
          <div className="empty-state"><h2>Sin coincidencias</h2><Button variant="secondary" onClick={() => changeFilters({ scenario: '' })}>Quitar filtros</Button></div>}
      </>}
  </main>
}

function ShareSummary({ scenario, close }: { scenario: Scenario; close: () => void }) {
  const [status, setStatus] = useState('')
  const example = scenarios[scenario]
  const text = `PielScan · Escenario simulado\n${example.title}\nOrientación educativa: ${example.guidance}`
  const supportsShare = typeof navigator.share === 'function' && (navigator.canShare?.({ text }) ?? true)
  return <section className="share-summary">
    <h2>Compartir resumen</h2>
    <p>Solo se comparte el texto educativo del escenario. La foto y los datos de la observación se quedan en este navegador.</p>
    <textarea aria-label="Resumen para compartir" readOnly rows={6} value={text} />
    {supportsShare && <Button onClick={async () => {
      try { await navigator.share({ text }); setStatus('Se abrió la opción de compartir.') }
      catch (error) { if (!(error instanceof DOMException && error.name === 'AbortError')) setStatus('No se pudo abrir el menú. Puedes copiar el resumen.') }
    }}>Compartir con una aplicación</Button>}
    <Button variant="secondary" onClick={async () => {
      try { await navigator.clipboard.writeText(text); setStatus('Resumen copiado.') }
      catch { setStatus('Selecciona el texto del resumen para copiarlo.') }
    }}>Copiar resumen</Button>
    <Button variant="text" onClick={close}>Cerrar resumen</Button>
    {status && <p role="status">{status}</p>}
  </section>
}

export function RecordDetail({ record, name, back, update, remove, audio }: {
  record: Observation; name: string; back: () => void; audio: boolean
  update: (input: ObservationInput) => Promise<void>; remove: () => Promise<void>
}) {
  const [mode, setMode] = useState<'view' | 'edit' | 'delete' | 'share'>('view')
  const [fields, setFields] = useState<{ scenario: Scenario | ''; note: string }>(record)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  function changeMode(next: typeof mode) {
    setError('')
    setMode(next)
  }

  async function commit() {
    if (busy) return
    setError('')
    setBusy(true)
    try {
      if (mode === 'delete') await remove()
      else if (fields.scenario) {
        await update({ ...record, photo: record.photo, scenario: fields.scenario, note: fields.note.trim() })
        setMode('view')
      }
    } catch (error) {
      setError(error instanceof Error ? error.message : 'No se pudo completar la acción. Inténtalo de nuevo.')
    } finally { setBusy(false) }
  }

  if (mode === 'edit') return <RecordScreen title="Editar registro" name={name} back={() => { if (!busy) changeMode('view') }}>
    <img className="observation-photo" src={record.photo} alt="Foto del registro" />
    <form className="record-form" onSubmit={event => { event.preventDefault(); void commit() }}>
      <ObservationFields guided={!!record.signs} value={fields} onChange={setFields} />
      <ErrorMessage message={error} />
      <Button disabled={busy}>Guardar cambios</Button>
    </form>
  </RecordScreen>

  return <RecordScreen title={record.signs ? "Orientación de cuidado" : "Resultado simulado"} name={[name, record.zone].filter((line): line is string => Boolean(line)).join(' · ')} back={() => { if (!busy) back() }}>
    <p className="field-note">{recordDate(record.capturedAt ?? record.createdAt)}</p>
    <ResultBody record={record} audio={audio} />
    {record.note && <section className="result-guidance"><h2>Observación</h2><p className="observation-note">{record.note}</p></section>}
    {mode === 'share' && record.signs ? <GuidedShare record={record} close={()=>changeMode('view')}/> : mode === 'share' ? <ShareSummary scenario={record.scenario} close={() => changeMode('view')} /> : mode === 'delete' ?
      <section className="share-summary">
        <h2>¿Eliminar este registro?</h2><p>La foto y la observación se borrarán del historial.</p>
        <ErrorMessage message={error} />
        <Button onClick={() => void commit()} disabled={busy}>Eliminar definitivamente</Button>
        <Button variant="secondary" onClick={() => changeMode('view')} disabled={busy}>Cancelar</Button>
      </section> : <>
        <Button onClick={() => changeMode('share')}><Share2 size={18} aria-hidden="true" />Compartir resultado</Button>
        <div className="record-grid">
          <Button variant="secondary" onClick={() => { setFields(record); changeMode('edit') }}>Editar registro</Button>
          <Button variant="text" onClick={() => changeMode('delete')}>Eliminar registro</Button>
        </div>
      </>}
  </RecordScreen>
}

async function makeCard(lines: string[], photo?: string) {
  const canvas = document.createElement('canvas')
  const context = canvas.getContext('2d')
  if (!context) throw Error('Canvas unavailable')
  context.font = '24px sans-serif'
  const wrapped: string[] = []

  for (const paragraph of lines) {
    let line = ''
    for (const char of paragraph) {
      if (context.measureText(line + char).width > 650 || char === '\n') {
        wrapped.push(line)
        line = ''
      }
      if (char !== '\n') line += char
    }
    wrapped.push(line, '')
  }

  canvas.width = 720
  canvas.height = 80 + wrapped.length * 32 + (photo ? 340 : 0)
  context.fillStyle = '#f3eefa'
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.fillStyle = '#4c2882'
  context.font = '24px sans-serif'
  wrapped.forEach((line, index) => context.fillText(line, 32, 50 + index * 32))
  if (photo) {
    const image = new Image()
    image.src = photo
    await image.decode()
    const scale = Math.min(650 / image.width, 310 / image.height)
    context.drawImage(image, 32, canvas.height - 335, image.width * scale, image.height * scale)
  }
  const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob(value => value ? resolve(value) : reject(Error('PNG unavailable'))))
  return new File([blob], 'PielScan.png', { type: 'image/png' })
}

function GuidedShare({ record, close }: { record: ObservationInput; close: () => void }) {
  const [fallbackTime] = useState(Date.now)
  const [includePhoto, setIncludePhoto] = useState(false)
  const [includeNote, setIncludeNote] = useState(false)
  const [message, setMessage] = useState('')
  const [prepared, setPrepared] = useState<{ key: string; file: File }>()
  const content = [
    'PielScan', record.zone, recordDate(record.capturedAt ?? fallbackTime),
    scenarios[record.scenario].title, scenarios[record.scenario].guidance,
    record.signs?.join(', ') || 'Sin observaciones',
    includeNote ? record.note : '',
    record.visual ? 'Análisis visual experimental · ' + visualLabels[record.visual] + '. No descarta lesiones.' : '',
    'Orientación según las respuestas del cuidador.',
  ].filter((line): line is string => Boolean(line))
  const photo = includePhoto ? record.photo : undefined
  const key = JSON.stringify({ content, photo: includePhoto })
  const file = prepared?.key === key ? prepared.file : undefined

  useEffect(() => {
    let active = true
    setMessage('')
    const { content } = JSON.parse(key) as { content: string[] }
    void makeCard(content, photo).then(file => {
      if (active) setPrepared({ key, file })
    }).catch(() => {
      if (active) setMessage('No se pudo preparar la ficha. Cierra la vista previa y vuelve a intentarlo.')
    })
    return () => { active = false }
  }, [key, photo])

  function download() {
    if (!file) return
    const url = URL.createObjectURL(file)
    const link = document.createElement('a')
    link.href = url
    link.download = file.name
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 60000)
  }

  async function share() {
    if (!file) return
    try { await navigator.share({ files: [file], title: 'PielScan' }) }
    catch (error) {
      if (!(error instanceof DOMException && error.name === 'AbortError')) setMessage('No se pudo abrir el menú. Puedes descargar la ficha.')
    }
  }

  return <section className="share-summary">
    <h2>Vista previa de la ficha</h2>
    {content.map((line, index) => <p key={index}>{line}</p>)}
    <label className="sign-choice"><input type="checkbox" checked={includePhoto} onChange={event => setIncludePhoto(event.target.checked)} />Incluir fotografía</label>
    {record.note && <label className="sign-choice"><input type="checkbox" checked={includeNote} onChange={event => setIncludeNote(event.target.checked)} />Incluir nota</label>}
    {photo && <img className="observation-photo" src={photo} alt="Fotografía incluida" />}
    <Button onClick={download} disabled={!file}>Descargar ficha</Button>
    {file && navigator.canShare?.({ files: [file] }) && <Button variant="secondary" onClick={() => void share()}>Compartir ficha con una aplicación</Button>}
    <Button variant="text" onClick={close}>Cancelar</Button>
    <p role="status">{message || (!file ? 'Preparando ficha…' : '')}</p>
  </section>
}

