import { openDB } from 'idb'
import { starter, initial } from './learning'

let db,
  revision = 0
// IndexedDB commits asynchronously. Keep the latest uncommitted action
// across an immediate refresh or closing a tab during a spelling question.
const pendingKey = 'nihongo-kobu.pending'
const owner = Date.now() + '-' + Math.random()
let seq = 0
export function checkpoint(progress) {
  const id = owner + '-' + ++seq
  try {
    localStorage.setItem(pendingKey, JSON.stringify({ id, owner, base: revision, progress }))
  } catch {
    /* IndexedDB can still work if localStorage is disabled or full. */
  }
  return id
}
function pending() {
  try {
    return JSON.parse(localStorage.getItem(pendingKey))
  } catch {
    return null
  }
}
export function committed(id) {
  if (id === pending()?.id)
    try {
      localStorage.removeItem(pendingKey)
    } catch {}
}
export async function restore() {
  db = await openDB('nihongo-kobu', 1, {
    upgrade(db) {
      db.createObjectStore('books', { keyPath: 'book_id' })
      db.createObjectStore('state')
    },
  })
  const tx = db.transaction(['state', 'books'], 'readonly')
  const [saved, books] = await Promise.all([
    tx.objectStore('state').get('learning'),
    tx.objectStore('books').getAll(),
  ])
  if (!books.some((b) => b.book_id === starter.book_id)) books.unshift(starter)
  revision = saved?.revision || 0
  const draft = pending()
  if (
    draft?.progress &&
    (draft.base === revision || (draft.base < revision && saved?.owner === draft.owner))
  ) {
    await store(draft.progress)
    committed(draft.id)
    return { books, progress: draft.progress }
  }
  return { books, progress: saved?.progress || initial() }
}

// Book import and switching to it commit together. Another tab must reload
// before it can overwrite a more recent session.
export async function store(progress, book) {
  if (!db) throw new Error('无法打开本机存储')
  const tx = db.transaction(book ? ['books', 'state'] : ['state'], 'readwrite')
  const state = tx.objectStore('state')
  if (((await state.get('learning'))?.revision || 0) !== revision) {
    await tx.done
    throw new Error('其他页面已更新进度，请刷新后再试。')
  }
  const writes = [state.put({ progress, owner, revision: revision + 1 }, 'learning')]
  if (book) writes.push(tx.objectStore('books').put(book))
  await Promise.all([...writes, tx.done])
  revision++
}
