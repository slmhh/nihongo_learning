import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist/legacy/build/pdf.mjs'
import worker from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'

GlobalWorkerOptions.workerSrc = worker

export function openPaper(data) {
  const path = import.meta.env.DEV ? '/node_modules/pdfjs-dist/' : './pdfjs/'
  const base = new URL(path, document.baseURI)
  return getDocument({
    data,
    cMapUrl: new URL('cmaps/', base).href,
    wasmUrl: new URL('wasm/', base).href,
  })
}

export function renderCrop(page, canvas, [, top, bottom]) {
  const viewport = page.getViewport({ scale: 2400 / page.getViewport({ scale: 1 }).height })
  // Skip the binding / page tabs, keeping the original furigana and diagrams.
  const margin = Math.floor(viewport.width * 0.066)
  canvas.width = Math.ceil(viewport.width) - margin * 2
  canvas.height = Math.ceil(((bottom - top) * viewport.height) / 1000)
  return page.render({
    canvas,
    viewport,
    transform: [1, 0, 0, 1, -margin, (-top * viewport.height) / 1000],
  })
}
