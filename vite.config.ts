/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
import { execSync } from 'node:child_process'

const commit = (() => { try { return execSync('git rev-parse --short HEAD').toString().trim() } catch { return 'dev' } })()
const build = `${new Date().toISOString().slice(0, 16).replace('T', ' ')} · ${commit}`

// version.json neben index.html: Laufende Seiten (vor allem die Android-App, die lange im Hintergrund lebt)
// vergleichen damit ihren Stand und laden neu, wenn eine neuere Version online ist.
const versionFile = (): Plugin => ({
  name: 'zugzwang-version-file',
  generateBundle() {
    this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ build }) })
  },
})

export default defineConfig({
  plugins: [react(), versionFile()],
  base: './',
  define: {
    __APP_VERSION__: JSON.stringify('0.56'),
    __APP_BUILD__: JSON.stringify(build),
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
    testTimeout: 120_000,
  },
})
