import levels from '../wordbooks/catalog.json' with { type: 'json' }
import { firstBook } from './learning.js'

// A previously imported complete book already owns the card IDs and progress.
// Keep any unrelated, shorter custom book with a reserved name separate.
export function bookshelf(books) {
  const saved = new Map(books.map((book) => [book.book_id, book]))
  const shelf = [saved.get(firstBook)]
  saved.delete(firstBook)
  for (const meta of levels) {
    let id = meta.book_id
    const local = saved.get(id)
    if (local && !isLevelBook(local, meta)) {
      id += '-builtin'
      while (saved.has(id) && !isLevelBook(saved.get(id), meta)) id += '-2'
    }
    shelf.push({ ...meta, book_id: id, ...saved.get(id) })
    saved.delete(id)
  }
  return [...shelf, ...saved.values()]
}

function isLevelBook(book, meta) {
  if (book.entries.length < meta.count) return false
  const ids = new Set(book.entries.map((entry) => entry.id))
  const prefix = meta.level.toLowerCase() + '-'
  for (let i = 1; i <= meta.count; i++) {
    if (!ids.has(prefix + String(i).padStart(4, '0'))) return false
  }
  return true
}

export async function loadLevel(meta, signal) {
  const response = await fetch('./wordbooks/' + meta.file, { signal })
  if (!response.ok) throw new Error('打开词书失败，请检查网络后重试。')
  const book = await response.json()
  if (
    book.book_id !== 'jlpt-' + meta.level.toLowerCase() ||
    book.version !== 1 ||
    book.entries.length !== meta.count ||
    !isLevelBook(book, meta)
  ) {
    throw new Error('词书与目录版本不一致，请刷新页面后重试。')
  }
  return { ...book, book_id: meta.book_id }
}
