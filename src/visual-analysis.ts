export type VisualResult = 'unmarked' | 'possible' | 'inconclusive' | 'unavailable'

export const visualLabels: Record<VisualResult, string> = {
  unmarked: 'Sin alteraciones visibles identificadas por el modelo',
  possible: 'Posibles alteraciones visibles',
  inconclusive: 'Imagen no concluyente',
  unavailable: 'Análisis visual no disponible',
}

const size = 160
const area = size * size
const mean = [.485, .456, .406]
const deviation = [.229, .224, .225]

export function createVisualAnalyzer() {
  const lifecycle = new AbortController()
  let worker: Worker | undefined

  function dispose() {
    lifecycle.abort()
    worker?.terminate()
    worker = undefined
  }

  async function analyze(photo: string): Promise<VisualResult> {
    try {
      const image = new Image()
      image.src = photo
      await image.decode()
      const side = Math.min(image.naturalWidth, image.naturalHeight)
      if (side < size) return 'inconclusive'
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = size
      const context = canvas.getContext('2d', { willReadFrequently: true })
      if (!context) return 'unavailable'
      context.drawImage(image, (image.naturalWidth - side) / 2, (image.naturalHeight - side) / 2, side, side, 0, 0, size, size)
      const { data } = context.getImageData(0, 0, size, size)
      const luminance = new Float32Array(area)
      let light = 0
      for (let i = 0; i < area; i++) {
        luminance[i] = data[i * 4] * .299 + data[i * 4 + 1] * .587 + data[i * 4 + 2] * .114
        light += luminance[i]
      }
      let detail = 0
      for (let y = 1; y < size - 1; y++) {
        for (let x = 1; x < size - 1; x++) {
          const i = y * size + x
          detail += (4 * luminance[i] - luminance[i - 1] - luminance[i + 1] - luminance[i - size] - luminance[i + size]) ** 2
        }
      }
      if (light / area < 35 || light / area > 230 || detail / (size - 2) ** 2 < 16) return 'inconclusive'
      const input = new Float32Array(area * 3)
      for (let channel = 0; channel < 3; channel++) {
        for (let i = 0; i < area; i++) {
          input[channel * area + i] = (data[i * 4 + channel] / 255 - mean[channel]) / deviation[channel]
        }
      }
      const timeout = window.setTimeout(() => lifecycle.abort(), 15000)
      const metadata = await fetch('/models/metrics.json', { signal: lifecycle.signal }).then(response => {
        if (!response.ok) throw Error('Model settings unavailable')
        return response.json() as Promise<{ similarityFloor: number; threshold: number }>
      }).finally(() => clearTimeout(timeout))
      if (lifecycle.signal.aborted) return 'unavailable'
      const active = worker ??= new Worker(new URL('./scanner.worker.ts', import.meta.url), { type: 'module' })
      return await new Promise(resolve => {
        const stop = () => finish('unavailable')
        const timer = window.setTimeout(stop, 25000)
        lifecycle.signal.addEventListener('abort', stop, { once: true })
        function finish(result: VisualResult) {
          clearTimeout(timer)
          lifecycle.signal.removeEventListener('abort', stop)
          active.onmessage = active.onerror = null
          if (result === 'unavailable') dispose()
          resolve(result)
        }
        active.onerror = () => finish('unavailable')
        active.onmessage = ({ data: result }: MessageEvent<{ score: number; similarity: number } | null>) => {
          if (!result || !Number.isFinite(result.score) || !Number.isFinite(result.similarity)) return finish('unavailable')
          if (result.similarity < metadata.similarityFloor) return finish('inconclusive')
          if (result.score >= metadata.threshold) return finish('possible')
          if (result.score <= 1 - metadata.threshold) return finish('unmarked')
          finish('inconclusive')
        }
        active.postMessage(input, [input.buffer])
      })
    } catch {
      dispose()
      return 'unavailable'
    }
  }

  return { analyze, dispose }
}
