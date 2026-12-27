import { openDB } from 'idb'
import manifest from '../../resources/jlpt/manifest.json' with { type: 'json' }

const files = manifest.files.filter(
  (f) => f.level === 'N5' && /^(V|G|R|L|Q[1-4])$/.test(f.component),
)

let storage
function cache() {
  return (storage ??= openDB('nihongo-jlpt', 1, {
    upgrade(db) {
      db.createObjectStore('assets')
    },
  }))
}

export function source(year, component) {
  const match = files.find((f) => f.edition_year === year && f.component === component)
  // The two archived editions share a directory layout and support CORS.
  const url = files
    .find((f) => f.edition_year === 2018 && f.component === component)
    .retrieved_from.replace('2018/', year + '/')
  return { ...match, url }
}

async function validate(bytes, file) {
  if (bytes.byteLength !== file.bytes) throw new Error('文件大小不符')
  // Web Crypto is unavailable over HTTP when a phone previews the site on LAN.
  const digest = globalThis.crypto?.subtle
    ? await crypto.subtle.digest('SHA-256', bytes)
    : (await import('@noble/hashes/sha2.js')).sha256(new Uint8Array(bytes))
  const hash = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('')
  if (hash !== file.sha256) throw new Error('文件校验失败，请选用与资料清单一致的版本')
}

export async function cachedFiles() {
  const keys = new Set(await (await cache()).getAllKeys('assets'))
  return [2012, 2018].filter((y) =>
    files.filter((f) => f.edition_year === y).every((f) => keys.has(f.sha256)),
  )
}

const pending = new Map()
export function loadFile(year, component) {
  const file = source(year, component)
  if (!pending.has(file.sha256)) {
    pending.set(
      file.sha256,
      read(file).finally(() => pending.delete(file.sha256)),
    )
  }
  return pending.get(file.sha256)
}

async function read(file) {
  const db = await cache().catch(() => null)
  const stored = await db?.get('assets', file.sha256).catch(() => null)
  if (stored) return stored

  const response = await fetch(file.url, {
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    signal: AbortSignal.timeout(30000),
  })
  if (!response.ok) throw new Error('暂时无法下载试卷材料')
  const bytes = await response.arrayBuffer()
  await validate(bytes, file)
  const blob = new Blob([bytes], {
    type: file.component.startsWith('Q') ? 'audio/mpeg' : 'application/pdf',
  })
  await db?.put('assets', blob, file.sha256).catch(() => {})
  return blob
}

export async function importPapers(file) {
  const { BlobReader, BlobWriter, ZipReader } = await import('@zip.js/zip.js')
  const zip = new ZipReader(new BlobReader(file), { useWebWorkers: false })
  try {
    const entries = await zip.getEntries().catch(() => {
      throw new Error('无法打开压缩包，请选择 N5 资料 ZIP 或全级别合集。')
    })
    const available = files.map((f) => ({
      file: f,
      entry: entries.find((e) => e.filename === f.file || e.filename.endsWith('/' + f.file)),
    }))
    const years = [2012, 2018].filter((year) =>
      available.some((r) => r.file.edition_year === year && r.entry),
    )
    if (!years.length) throw new Error('未找到 N5 试卷，请保留 N5/年份/文件名 的目录结构。')
    const data = []
    for (const { file: f, entry } of available) {
      if (!years.includes(f.edition_year)) continue
      if (!entry || entry.uncompressedSize !== f.bytes || entry.encrypted)
        throw new Error('资料不完整或版本不符，请检查 ' + f.file)
      const blob = await entry.getData(
        new BlobWriter(f.file.endsWith('.mp3') ? 'audio/mpeg' : 'application/pdf'),
      )
      await validate(await blob.arrayBuffer(), f)
      data.push([f.sha256, blob])
    }
    const tx = (await cache()).transaction('assets', 'readwrite')
    await Promise.all([...data.map(([key, blob]) => tx.store.put(blob, key)), tx.done])
    return years
  } finally {
    await zip.close()
  }
}
