import { useState } from 'react'
import { BookOpen, ChevronRight, CirclePlay } from 'lucide-react'
import { ReadAloud, SignResources } from './access'
import type { Profile } from './data'
import { Back, Button, Field, Select, useScreenFocus } from './ui'

import { guides, type Guide } from './care-guides'

function GuideDetail({ guide, audio, back }: { guide: Guide; audio: boolean; back: () => void }) {
  const heading = useScreenFocus(guide.title)
  const [playing, setPlaying] = useState(false)
  const video = guide.video
  return <article className="module-detail">
    <Back onClick={back} label="Volver a la biblioteca" />
    <p className="field-note">{guide.category}</p><h2 ref={heading} tabIndex={-1}>{guide.title}</h2><p className="subtitle">{guide.intro}</p>
    {guide.image && <img className="guide-image" src={guide.image.src} alt={guide.image.alt} />}
    {guide.sections.map(paragraph => <p className="module-paragraph" key={paragraph}>{paragraph}</p>)}
    {audio && <ReadAloud text={`${guide.title}. ${guide.intro} ${guide.sections.join(' ')}`} label="Escuchar guía" />}
    {video && <section className="library-video">
      <h3>Video en español</h3><p className="field-note">{video.publisher}</p>
      {playing ? <>
        <iframe className="library-player" src={`https://www.youtube-nocookie.com/embed/${video.id}?rel=0&hl=es&cc_lang_pref=es`}
          title={`Video en español: ${guide.title}`} referrerPolicy="strict-origin" allow="encrypted-media; fullscreen; picture-in-picture" allowFullScreen />
        <Button variant="secondary" onClick={() => setPlaying(false)}>Cerrar reproductor</Button>
      </> : <Button variant="secondary" onClick={() => setPlaying(true)}><CirclePlay size={19} aria-hidden="true" />Cargar video de YouTube</Button>}
      <div className="library-video-links">
        <a className="source-link" href={`https://www.youtube.com/watch?v=${video.id}`} target="_blank" rel="noreferrer">Abrir en YouTube</a>
        <a className="source-link" href={video.page} target="_blank" rel="noreferrer">Página de la institución</a>
      </div>
    </section>}
    <a className="source-link" href={guide.source.url} target="_blank" rel="noreferrer">{guide.source.label}</a>
  </article>
}

export function Library({ profile }: { profile: Profile }) {
  const [category, setCategory] = useState('')
  const [selected, setSelected] = useState<Guide>()
  const categories = [...new Set(guides.map(guide => guide.category))]
  if (selected) return <GuideDetail guide={selected} audio={profile.access.readAloud} back={() => setSelected(undefined)} />

  const visible = guides.filter(guide => !category || guide.category === category)
  const suggested = visible.filter(guide => profile.priorities.includes(guide.priority))
  const others = visible.filter(guide => !profile.priorities.includes(guide.priority))
  function guideRows(items: Guide[]) {
    return items.map(guide => <button className="row" type="button" key={guide.title} onClick={() => setSelected(guide)}>
      {guide.image ? <img className="record-thumb" src={guide.image.src} alt="" loading="lazy" /> : <span className="tile-icon">{guide.video ? <CirclePlay size={20} aria-hidden="true" /> : <BookOpen size={20} aria-hidden="true" />}</span>}
      <span className="row-copy"><strong>{guide.title}</strong><small>{guide.category}{guide.video ? ' · Incluye video' : ''}</small></span>
      <ChevronRight size={18} className="row-chevron" aria-hidden="true" />
    </button>)
  }

  return <section className="care-module">
    <Field label="Categoría"><Select value={category} onChange={event => setCategory(event.target.value)}>
      <option value="">Todas las categorías</option>{categories.map(item => <option key={item}>{item}</option>)}<option value="signs">Lengua de señas</option>
    </Select></Field>
    {suggested.length > 0 && <section><h2>Según tus prioridades</h2>{guideRows(suggested)}</section>}
    {others.length > 0 && <section><h2>{suggested.length ? 'Más recursos' : 'Recursos'}</h2>{guideRows(others)}</section>}
    {category === 'signs' && <SignResources />}
  </section>
}
