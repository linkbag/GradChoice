import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'
import { parseHomeCounts } from './src/types/homeCounts.ts'

async function getBuildCounts() {
  const sources = [
    ['gateway', process.env.HOME_COUNTS_URL],
    ['public API', process.env.PUBLIC_HOME_COUNTS_URL],
    ['previous release', process.env.PREVIOUS_HOME_COUNTS_URL],
  ]
  for (const [name, url] of sources) {
    if (!url) continue
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(12_000) })
      if (response.ok) {
        const counts = parseHomeCounts(await response.json())
        if (counts) return counts
      }
    } catch {
      // A release can use the previous snapshot or start with the live API.
    }
    console.warn(`Homepage count snapshot unavailable from ${name}.`)
  }
  return null
}

export default defineConfig(async ({ command }) => {
  const counts = command === 'build' ? await getBuildCounts() : null
  return {
    define: { __BUILD_HOME_COUNTS__: JSON.stringify(counts) },
    plugins: [react(), {
      name: 'home-counts-snapshot',
      generateBundle() {
        if (counts) this.emitFile({ type: 'asset', fileName: 'home-counts.json', source: JSON.stringify(counts) })
      },
    }],
    resolve: { alias: { '@': path.resolve(import.meta.dirname, './src') } },
    server: {
      port: 3000,
      proxy: {
        '/api': {
          target: 'http://localhost:8000',
          changeOrigin: true,
          rewrite: (pathname: string) => pathname.replace(/^\/api/, ''),
        },
      },
    },
  }
})
