import { env, InferenceSession, Tensor } from 'onnxruntime-web/wasm'
import wasm from 'onnxruntime-web/ort-wasm-simd-threaded.wasm?url'
import moduleUrl from 'onnxruntime-web/ort-wasm-simd-threaded.mjs?url'

env.wasm.numThreads = 1
env.wasm.wasmPaths = { wasm, mjs: moduleUrl }

let model: Promise<InferenceSession> | undefined

self.onmessage = async (event: MessageEvent<Float32Array>) => {
  try {
    model ??= InferenceSession.create('/models/pielscan-v1.onnx', { executionProviders: ['wasm'] })
    const session = await model
    const input = new Tensor('float32', event.data, [1, 3, 160, 160])
    const outputs = await session.run({ image: input })
    self.postMessage({
      score: Number(outputs.score.data[0]),
      similarity: Math.max(...Array.from(outputs.similarity.data, Number)),
    })
    input.dispose()
    Object.values(outputs).forEach(output => output.dispose())
  } catch {
    model = undefined
    self.postMessage(null)
  }
}
