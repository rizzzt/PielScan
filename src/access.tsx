import { useEffect, useRef, useState } from 'react'
import { Volume2 } from 'lucide-react'
import { Button } from './ui'

export function ReadAloud({ text, label = 'Escuchar contenido' }: { text: string; label?: string }) {
  const [status, setStatus] = useState('')
  const [reading, setReading] = useState(false)
  const active = useRef<SpeechSynthesisUtterance | null>(null)

  useEffect(() => {
    window.speechSynthesis?.getVoices()
    return () => {
      if (active.current) {
        active.current = null
        window.speechSynthesis?.cancel()
      }
    }
  }, [])

  function read() {
    const speech = window.speechSynthesis
    if (active.current) {
      active.current = null
      speech.cancel()
      setReading(false)
      setStatus('')
      return
    }
    const voice = speech?.getVoices().find(voice => voice.localService && voice.lang.toLowerCase().startsWith('es'))
    if (!voice) {
      setStatus('Este navegador no dispone de una voz local en español. Puedes leer el contenido en pantalla.')
      return
    }
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.voice = voice
    utterance.onend = () => {
      if (active.current !== utterance) return
      active.current = null
      setReading(false)
    }
    utterance.onerror = event => {
      if (active.current !== utterance) return
      active.current = null
      setReading(false)
      if (event.error !== 'canceled' && event.error !== 'interrupted') setStatus('No se pudo iniciar la lectura.')
    }
    setStatus('')
    speech.cancel()
    active.current = utterance
    setReading(true)
    speech.speak(utterance)
  }

  return <div className="read-aloud">
    <Button variant="secondary" onClick={read}><Volume2 size={18} aria-hidden="true" />{reading ? 'Detener lectura' : label}</Button>
    {status && <p role="status" className="field-note">{status}</p>}
  </div>
}

export function SignResources() {
  return <section className="module-detail sign-resources">
    <h2>Recursos en lengua de señas</h2>
    <p className="field-note">Materiales externos en su lengua original. Cada enlace identifica la lengua y la entidad que lo publica.</p>
    <div><a className="source-link" href="https://www.cnse.es/media/k2/attachments/GUIA_BUEN-TRATO-PS-MAYORES.pdf" target="_blank" rel="noreferrer">Buen trato a las personas mayores sordas</a>
      <p className="field-note">CNSE · Lengua de Signos Española (LSE). La guía enlaza a videos en LSE desde sus secciones.</p></div>
    <div><a className="source-link" href="https://conecta.insor.gov.co/destacados/camino-a-la-salud-auditiva/" target="_blank" rel="noreferrer">Camino a la salud auditiva</a>
      <p className="field-note">INSOR · Lengua de Señas Colombiana (LSC). Recursos audiovisuales sobre el cuidado auditivo.</p></div>
  </section>
}
