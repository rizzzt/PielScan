import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { Camera, Flashlight, ImageIcon, Images, SwitchCamera, X } from 'lucide-react'
import { readPhoto } from './data'
import { ReadAloud } from './access'
import { Button, ErrorMessage } from './ui'

type TorchTrack = MediaTrackCapabilities & { torch?: boolean }
type TorchConstraint = MediaTrackConstraintSet & { torch: boolean }

const samples = [
  { label: 'Antebrazo', file: '/muestra-antebrazo.jpg' },
  { label: 'Talón', file: '/muestra-talon.jpg' },
]
const instructions = ['Usa buena luz y evita sombras fuertes.', 'Centra la zona y mantén el teléfono firme.', 'Comprueba que la imagen esté nítida antes de guardarla.']

function permissionError(error: unknown) {
  if (error instanceof DOMException) {
    if (error.name === 'NotAllowedError' || error.name === 'SecurityError') {
      return 'La cámara está bloqueada. Permite el acceso en tu navegador o elige una foto.'
    }
    if (error.name === 'NotFoundError') return 'No encontramos una cámara. Elige una foto de la galería o de ejemplo.'
    if (error.name === 'NotReadableError') return 'La cámara está ocupada o no responde. Cierra otras aplicaciones que la usen e inténtalo de nuevo.'
  }
  return 'No se pudo abrir la cámara. Inténtalo de nuevo o elige una imagen.'
}

export function Capture({ onPhoto, onBack, audio }: { onPhoto: (photo: string) => void; onBack: () => void; audio: boolean }) {
  const video = useRef<HTMLVideoElement>(null)
  const gallery = useRef<HTMLInputElement>(null)
  const stream = useRef<MediaStream | null>(null)
  const disposed = useRef(false)
  const request = useRef(0)
  const facingMode = useRef<'environment' | 'user'>('environment')
  const [camera, setCamera] = useState(false)
  const [ratio, setRatio] = useState(1)
  const [ready, setReady] = useState(false)
  const [opening, setOpening] = useState(false)
  const [photoBusy, setPhotoBusy] = useState(false)
  const [showSamples, setShowSamples] = useState(false)
  const [torch, setTorch] = useState(false)
  const [torchAvailable, setTorchAvailable] = useState(false)
  const [torchBusy, setTorchBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    disposed.current = false
    void openCamera()
    return () => {
      disposed.current = true
      request.current++
      stream.current?.getTracks().forEach(track => track.stop())
    }
  }, [])

  async function openCamera(facing: 'environment' | 'user' = facingMode.current, switching = false) {
    const attempt = ++request.current
    const previous = facingMode.current
    stream.current?.getTracks().forEach(track => track.stop())
    stream.current = null
    if (video.current) video.current.srcObject = null
    setCamera(false)
    setTorchAvailable(false)
    setError('')
    if (!navigator.mediaDevices?.getUserMedia) {
      setError('Este navegador no puede acceder a la cámara desde aquí. Usa la galería o una imagen de muestra.')
      return
    }
    setOpening(true)
    setReady(false)
    try {
      const next = await navigator.mediaDevices.getUserMedia({ video: { facingMode: switching ? { exact: facing } : { ideal: facing } }, audio: false })
      if (disposed.current || attempt !== request.current) { next.getTracks().forEach(track => track.stop()); return }
      stream.current = next
      const track = next.getVideoTracks()[0]
      const actual = track.getSettings().facingMode
      facingMode.current = actual === 'user' || actual === 'environment' ? actual : facing
      setTorchAvailable((track.getCapabilities?.() as TorchTrack | undefined)?.torch === true)
      setTorch(false)
      track.addEventListener('ended', () => {
        if (disposed.current || stream.current !== next) return
        stream.current?.getTracks().forEach(item => item.stop())
        stream.current = null
        setCamera(false)
        setReady(false)
        setError('La cámara se desconectó. Puedes volver a abrirla o elegir una imagen.')
      }, { once: true })
      if (video.current) video.current.srcObject = next
      setCamera(true)
      await video.current?.play()
    } catch (error) {
      if (!disposed.current && attempt === request.current) {
        if (switching) {
          await openCamera(previous)
          if (stream.current) setError('La otra cámara no está disponible en este dispositivo.')
          return
        }
        stream.current?.getTracks().forEach(track => track.stop())
        stream.current = null
        setCamera(false)
        setError(permissionError(error))
      }
    } finally {
      if (!disposed.current && attempt === request.current) setOpening(false)
    }
  }

  async function switchTorch() {
    const track = stream.current?.getVideoTracks()[0]
    if (!track) return
    setTorchBusy(true)
    try {
      const constraint: TorchConstraint = { torch: !torch }
      await track.applyConstraints({ advanced: [constraint] })
      const settings = track.getSettings() as MediaTrackSettings & { torch?: boolean }
      setTorch(settings.torch ?? !torch)
    } catch {
      setError('No pudimos cambiar la linterna.')
    } finally {
      setTorchBusy(false)
    }
  }

  function takePhoto() {
    const source = video.current
    if (!source?.videoWidth) return
    const scale = Math.min(1, 1100 / Math.max(source.videoWidth, source.videoHeight))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(source.videoWidth * scale))
    canvas.height = Math.max(1, Math.round(source.videoHeight * scale))
    const context = canvas.getContext('2d')
    if (!context) { setError('No pudimos tomar la foto. Inténtalo de nuevo.'); return }
    context.drawImage(source, 0, 0, canvas.width, canvas.height)
    onPhoto(canvas.toDataURL('image/jpeg', 0.84))
  }

  async function choosePhoto(source: File | string) {
    setPhotoBusy(true)
    setError('')
    try {
      const blob = typeof source === 'string' ? await fetch(source).then(response => {
        if (!response.ok) throw new Error('Imagen no disponible')
        return response.blob()
      }) : source
      const photo = await readPhoto(blob, 1100)
      if (!disposed.current) onPhoto(photo)
    } catch {
      if (!disposed.current) setError('No pudimos abrir la imagen. Prueba con otra foto.')
    } finally {
      if (!disposed.current) setPhotoBusy(false)
    }
  }

  return <main className="screen camera-screen" aria-label="Cámara">
    <div className="camera-stage">
      <video ref={video} muted playsInline onResize={event => {
        const { videoWidth, videoHeight } = event.currentTarget
        if (videoWidth && videoHeight) setRatio(videoWidth / videoHeight)
      }} onCanPlay={() => setReady(true)} aria-label="Vista previa" />
      {camera && ready && <span className="camera-frame" style={{ '--camera-ratio': ratio } as CSSProperties} aria-hidden="true" />}
    </div>
    <header className="camera-bar">
      <button type="button" aria-label="Cerrar cámara" onClick={onBack}><X aria-hidden="true" /></button>
      <h1>Cámara</h1>
      <button type="button" aria-label={torch ? 'Apagar linterna' : 'Encender linterna'} aria-pressed={torch}
        disabled={!camera || !torchAvailable || torchBusy} onClick={() => void switchTorch()}><Flashlight aria-hidden="true" /></button>
    </header>
    <footer className="camera-footer">
      <p role="status">{opening ? 'Permite el acceso cuando tu navegador lo solicite.' : camera ? 'Centra la piel y mantén el teléfono firme.' : 'Puedes elegir una foto de la galería.'}</p>
      <ErrorMessage message={error} />
      <div className="camera-actions">
        <button type="button" disabled={photoBusy} onClick={() => gallery.current?.click()}><ImageIcon aria-hidden="true" />Galería</button>
        <button type="button" className="camera-shutter" aria-label={camera ? 'Tomar foto' : 'Abrir cámara'}
          disabled={opening || photoBusy || (camera && !ready)} onClick={() => camera ? takePhoto() : void openCamera()}><Camera aria-hidden="true" /></button>
        <button type="button" disabled={!camera || opening || torchBusy} onClick={() => void openCamera(facingMode.current === 'user' ? 'environment' : 'user', true)}><SwitchCamera aria-hidden="true" />Girar</button>
      </div>
      <div className="camera-options">
        <details><summary>Consejos</summary><ol>{instructions.map(instruction => <li key={instruction}>{instruction}</li>)}</ol>
          {audio && <ReadAloud text={instructions.join(' ')} label="Escuchar instrucciones" />}
        </details>
        <button type="button" disabled={photoBusy} aria-expanded={showSamples} onClick={() => setShowSamples(value => !value)}><Images size={16} aria-hidden="true" /> Ilustraciones</button>
      </div>
      {showSamples && <div className="record-grid">{samples.map(sample => <Button key={sample.file} variant="secondary" disabled={photoBusy} onClick={() => void choosePhoto(sample.file)}>{sample.label}</Button>)}</div>}
      <input ref={gallery} type="file" accept="image/*" hidden onChange={event => {
        const file = event.target.files?.[0]
        event.target.value = ''
        if (file) void choosePhoto(file)
      }} />
    </footer>
  </main>
}
