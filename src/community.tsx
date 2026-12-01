import { useEffect, useState } from 'react'
import { Heart, MessageCircle, Plus } from 'lucide-react'
import { categories, type CommunityCategory, type Message, type Post } from './community-data'
import { listCommunity, writeCommunity } from './data'
import { Button, ErrorMessage, Field, PageHeading, Select } from './ui'

function dateLabel(date: number) {
  return new Intl.DateTimeFormat('es', { day: 'numeric', month: 'short' }).format(date)
}

export function CommunityPreview({ open }: { open: (id?: string) => void }) {
  return <section className="home-section community-preview" aria-labelledby="community-preview-title">
    <button type="button" className="community-preview-button" onClick={() => open()}>
    <span className="community-preview-heading">
      <span className="tile-icon"><MessageCircle size={20} aria-hidden="true" /></span>
      <span><strong id="community-preview-title">Comunidad de cuidadores</strong><small>Comparte experiencias de cuidado</small></span>
    </span>
    <span className="community-preview-link">Ver comunidad</span>
    </button>
  </section>
}

export function Community({ ownerId, back, initialPost }: { ownerId: string; back: () => void; initialPost?: string }) {
  const [posts, setPosts] = useState<Post[]>([])
  const [filter, setFilter] = useState('')
  const [selected, setSelected] = useState(initialPost)
  const [creating, setCreating] = useState(false)
  const [title, setTitle] = useState('')
  const [category, setCategory] = useState<CommunityCategory>('Consultas')
  const [body, setBody] = useState('')
  const [comment, setComment] = useState('')
  const [reply, setReply] = useState<Message>()
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const post = posts.find(item => item.id === selected)

  useEffect(() => {
    let cancelled = false
    listCommunity(ownerId).then(items => { if (!cancelled) setPosts(items) })
      .catch(() => { if (!cancelled) setError('No se pudo cargar la comunidad.') })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [ownerId])

  async function commit(id: string, update: (previous?: Post) => Post, finish?: () => void) {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      const result = await writeCommunity(ownerId, id, update)
      setPosts(items => [result, ...items.filter(item => item.id !== id)].sort((a, b) => b.date - a.date))
      finish?.()
    } catch { setError('No se pudo guardar el cambio en este dispositivo.') }
    finally { setBusy(false) }
  }

  function goBack() {
    if (creating) setCreating(false)
    else if (selected) { setSelected(undefined); setReply(undefined); setComment('') }
    else back()
    setError('')
  }

  function reaction(item: Post) {
    return <button type="button" className="community-reaction" aria-pressed={Boolean(item.reacted)} aria-label={item.reacted ? 'Quitar reacción' : 'Me gusta'} disabled={busy} onClick={() => void commit(item.id, previous => {
      const current = previous ?? item
      return { ...current, reacted: !current.reacted }
    })}>
      <Heart size={17} aria-hidden="true" fill={item.reacted ? 'currentColor' : 'none'} />{item.reactions + Number(Boolean(item.reacted))}
    </button>
  }

  function commentItem(message: Message, allowReply: boolean) {
    return <div className={`community-comment ${allowReply ? '' : 'community-reply'}`} key={message.id}>
      <p className="field-note"><strong>{message.author}</strong> · {dateLabel(message.date)}</p>
      <p className="observation-note">{message.text}</p>
      {allowReply && <button type="button" className="link-button" onClick={() => setReply(message)}>Responder a {message.author}</button>}
    </div>
  }

  return <main className="screen subpage community">
    <PageHeading title={creating ? 'Nueva publicación' : post ? 'Conversación' : 'Comunidad de cuidadores'} subtitle="Las publicaciones de ejemplo son ficticias. Tus aportes se guardan solo en este navegador." back={goBack} disabled={busy} />
    <ErrorMessage message={error} />
    {creating ? <form className="record-form" onSubmit={event => {
      event.preventDefault()
      const id = crypto.randomUUID()
      if (!title.trim() || !body.trim()) { setError('Escribe un título y un mensaje para publicar.'); return }
      void commit(id, () => ({
        id, author: 'Tú', date: Date.now(), category, title: title.trim(), text: body.trim(), reactions: 0, comments: [], local: true,
      }), () => { setTitle(''); setBody(''); setCreating(false); setSelected(id); setFilter('') })
    }}>
      <Field label="Título"><input required value={title} maxLength={90} onChange={event => setTitle(event.target.value)} /></Field>
      <Field label="Categoría"><Select value={category} onChange={event => setCategory(event.target.value as CommunityCategory)}>{categories.map(item => <option key={item}>{item}</option>)}</Select></Field>
      <Field label="Mensaje"><textarea required value={body} rows={5} maxLength={1500} onChange={event => setBody(event.target.value)} placeholder="Comparte una experiencia o escribe una pregunta." /></Field>
      <Button disabled={busy}>Publicar</Button>
    </form> : post ? <article className="module-detail">
      <p className="field-note">{post.category} · {post.local ? 'Publicación local' : 'Conversación de ejemplo'} · {post.author} · {dateLabel(post.date)}</p>
      <h2>{post.title}</h2><p className="observation-note">{post.text}</p>
      <div className="community-actions">{reaction(post)}</div>
      <h2>Comentarios</h2>
      {post.comments.length === 0 && <p className="field-note">Sé la primera persona en comentar.</p>}
      {post.comments.filter(message => !message.parent).map(message => <div key={message.id}>
        {commentItem(message, true)}
        {post.comments.filter(reply => reply.parent === message.id).map(reply => commentItem(reply, false))}
      </div>)}
      <form className="record-form" onSubmit={event => {
        event.preventDefault()
        if (!comment.trim()) { setError('Escribe un mensaje antes de enviarlo.'); return }
        const message = { id: crypto.randomUUID(), author: 'Tú', text: comment.trim(), date: Date.now(), parent: reply?.id, local: true }
        void commit(post.id, previous => {
          const current = previous ?? post
          return { ...current, comments: [...current.comments, message] }
        }, () => { setComment(''); setReply(undefined) })
      }}>
        {reply && <div className="section-heading"><p className="field-note">En respuesta a {reply.author}</p><button type="button" className="link-button" onClick={() => setReply(undefined)}>Cancelar respuesta</button></div>}
        <Field label={reply ? 'Tu respuesta' : 'Tu comentario'}><textarea required rows={3} value={comment} maxLength={700} onChange={event => setComment(event.target.value)} /></Field>
        <Button disabled={busy}>{reply ? 'Enviar respuesta' : 'Añadir comentario'}</Button>
      </form>
    </article> : <>
      <Button onClick={() => setCreating(true)} disabled={loading}><Plus size={18} aria-hidden="true" />Nueva publicación</Button>
      <Field label="Categoría"><Select value={filter} onChange={event => setFilter(event.target.value)}>
        <option value="">Todas las categorías</option>{categories.map(item => <option key={item}>{item}</option>)}
      </Select></Field>
      {loading ? <p role="status">Cargando publicaciones…</p> : <>
        {posts.filter(item => !filter || item.category === filter).map(item => <article className="community-post" key={item.id}>
          <p className="field-note">{item.category} · {item.local ? 'Local' : 'Ejemplo'} · {item.author} · {dateLabel(item.date)}</p>
          <h2><button type="button" className="community-title" onClick={() => setSelected(item.id)}>{item.title}</button></h2>
          <p className="community-excerpt">{item.text}</p>
          <div className="community-actions">{reaction(item)}<button type="button" className="community-reaction" onClick={() => setSelected(item.id)} aria-label={`Ver comentarios: ${item.title}`}><MessageCircle size={17} aria-hidden="true" />{item.comments.length}</button></div>
        </article>)}
      </>}
    </>}
  </main>
}
