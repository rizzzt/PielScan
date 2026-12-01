import { createHash } from 'node:crypto'
import { readdir, readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [{
    name: 'pielscan-static-worker',
    apply: 'build',
    async writeBundle(output, bundle) {
      const directory = output.dir
      if (!directory) return
      const entries = await readdir(new URL('./public/', import.meta.url), { withFileTypes: true })
      const modelFiles = await readdir(new URL('./public/models/', import.meta.url), { withFileTypes: true })
      const assets = Object.keys(bundle)
      const lazyFiles = [
        ...assets.filter(file => /(?:ort-wasm|scanner\.worker)/.test(file)),
        ...modelFiles.filter(entry => entry.isFile()).map(entry => `models/${entry.name}`),
      ].sort()
      const files = [...assets.filter(file => !lazyFiles.includes(file)), ...entries.filter(entry => entry.isFile()).map(entry => entry.name)].sort()
      const versionedFiles = [...files, ...lazyFiles]
      const worker = await readFile(new URL('./scripts/service-worker.js', import.meta.url), 'utf8')
      const hash = createHash('sha256').update(worker)
      const content = await Promise.all(versionedFiles.map(file => readFile(resolve(directory, file))))
      content.forEach((bytes, index) => { hash.update(versionedFiles[index]); hash.update(bytes) })
      const build = { name: `pielscan-static-${hash.digest('hex').slice(0, 16)}`, paths: files.map(file => `/${file}`), lazy: lazyFiles.map(file => `/${file}`) }
      await writeFile(resolve(directory, 'sw.js'), `const build = ${JSON.stringify(build)};\n${worker}`)
    },
  }],
  build: {
    assetsInlineLimit: 0,
    target: ['chrome107', 'edge107', 'firefox104', 'safari16'],
  },
})

