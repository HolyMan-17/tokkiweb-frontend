import { defineConfig, type Plugin } from 'vitest/config'
import react from '@vitejs/plugin-react'
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

// Preloads the critical fonts directly in the HTML so the browser fetches
// them at parse time instead of after JS executes.
function preloadFonts(): Plugin {
  return {
    name: 'preload-fonts',
    apply: 'build',
    writeBundle(options) {
      const outDir = options.dir ?? 'dist'
      const htmlPath = join(outDir, 'index.html')
      if (!existsSync(htmlPath)) return

      let source = readFileSync(htmlPath, 'utf8')

      const assetsDir = join(outDir, 'assets')
      const fontTargets = [
        'dynapuff-latin-700-normal',
        'sour-gummy-latin-400-normal',
        'sour-gummy-latin-600-normal',
      ]
      const preloads: string[] = []
      if (existsSync(assetsDir)) {
        const files = readdirSync(assetsDir)
        const logoFile = files.find(f => f.startsWith('tokki_logo-') && f.endsWith('.avif'))
        if (logoFile) {
          preloads.push(
            `<link rel="preload" href="/assets/${logoFile}" as="image" type="image/avif" fetchpriority="high" />`,
          )
        }
        for (const target of fontTargets) {
          const file = files.find(f => f.startsWith(target) && f.endsWith('.woff2'))
          if (file) {
            preloads.push(
              `<link rel="preload" href="/assets/${file}" as="font" type="font/woff2" crossorigin />`,
            )
          }
        }
      }
      if (preloads.length > 0) {
        source = source.replace('</head>', `    ${preloads.join('\n    ')}\n  </head>`)
        writeFileSync(htmlPath, source)
      }
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), preloadFonts()],
  server: {
    proxy: {
      '/api': {
        target: 'http://localhost:3000',
        changeOrigin: true,
      }
    }
  },
  build: {
    chunkSizeWarningLimit: 1000,
    target: ['es2022', 'chrome107', 'edge107', 'firefox104', 'safari16'],
    assetsInlineLimit: (filePath) => {
      if (filePath.endsWith('.woff2') || filePath.endsWith('.woff')) {
        return false
      }
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: './src/test/setup.ts',
    css: false,
    exclude: ['**/node_modules/**', '**/dist/**', '**/e2e/**', '**/.{idea,git,cache,output,temp}/**'],
    // Forks workers time out on some Windows setups; threads are faster to spawn.
    pool: 'threads',
    // Worker spawns on this machine can be slow under Defender — keep a modest
    // thread pool so Vitest finishes fast without timing out.
    fileParallelism: true,
    maxWorkers: 3,
  },
})