import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { readFileSync } from 'node:fs'
import levels from './wordbooks/catalog.json' with { type: 'json' }

export default defineConfig({
  plugins: [
    react(),
    {
      name: 'built-in-wordbooks',
      generateBundle() {
        for (const { file } of levels) {
          const fileName = 'wordbooks/' + file
          this.emitFile({ type: 'asset', fileName, source: readFileSync(fileName) })
        }
      },
    },
    {
      name: 'exam-pdf-resources',
      generateBundle() {
        // PDF.js looks up the Japanese character map and monochrome decoder by name.
        for (const path of [
          'cmaps/Adobe-Japan1-UCS2.bcmap',
          'cmaps/LICENSE',
          'wasm/jbig2.wasm',
          'wasm/jbig2_nowasm_fallback.js',
          'wasm/LICENSE_JBIG2',
          'wasm/LICENSE_PDFJS_JBIG2',
          'LICENSE',
        ]) {
          this.emitFile({
            type: 'asset',
            fileName: 'pdfjs/' + path,
            source: readFileSync('node_modules/pdfjs-dist/' + path),
          })
        }
      },
    },
  ],
  base: './',
  server: { port: 5173, strictPort: true },
})
