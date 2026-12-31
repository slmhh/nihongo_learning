import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { preview, maxBytes } from '../src/wordbook.js'
import { catalog, starter, studyRun, reviewRun } from '../src/learning.js'
import { bookshelf } from '../src/library.js'
import levels from '../wordbooks/catalog.json' with { type: 'json' }

const raw = (file) => readFileSync('wordbooks/' + file, 'utf8')
test('JLPT shelf lists every level in learning order and preserves existing book IDs', () => {
  const old = JSON.parse(raw('jlpt-n5-v1.json'))
  old.entries[0].meaning = '早上好（自定义）'
  const custom = { ...starter, book_id: 'jlpt-n4', book_title: '个人收藏' }
  const shelf = bookshelf([old, custom, starter])
  assert.deepEqual(
    shelf.map((b) => b.book_id),
    ['starter-week', 'jlpt-n5', 'jlpt-n4-builtin', 'jlpt-n3', 'jlpt-n2', 'jlpt-n1', 'jlpt-n4'],
  )
  assert.equal(shelf[1].entries, old.entries)
  assert.equal(shelf.at(-1), custom)
  assert.equal(shelf[2].entries, undefined)
  assert.equal(shelf[2].file, 'jlpt-n4-v1.json')
})

for (const meta of levels) {
  test(meta.level + ' validates and supports lessons, spelling, review and reimport', () => {
    const text = raw(meta.file)
    assert.ok(Buffer.byteLength(text) < maxBytes)
    const { book, added, warnings } = preview(text, 'json', [starter])
    assert.equal(added, meta.count)
    assert.equal(book.book_id, meta.book_id)
    assert.equal(book.book_title, meta.book_title)
    assert.equal(meta.lessons, Math.ceil(added / 20))
    assert.deepEqual(warnings, [])
    const again = preview(text, 'json', [starter, book])
    assert.equal(again.unchanged, meta.count)
    const { lists, cards } = catalog([book])
    const list = lists.get(meta.book_id)
    for (const [i, c] of list.entries()) {
      assert.equal(c.id, meta.level.toLowerCase() + '-' + String(i + 1).padStart(4, '0'))
      assert.equal(c.lesson, 1 + Math.floor(i / 20))
      assert.ok(c.tags.includes(meta.level))
      assert.ok(c.pos && c.example_ja && c.example_zh && c.example_ja !== c.example_zh)
      assert.doesNotMatch(
        [c.word, c.reading, c.meaning, c.example_ja, c.example_zh].join(' '),
        /[<>\[\]]|sound:/,
      )
      if (meta.level !== 'N5') assert.match(c.source, /egg rolls .*CC BY-NC 4.0/)
    }
    assert.equal(studyRun(book, list).steps[0].key, list[0].key)
    assert.equal(reviewRun([list.at(-1).key], cards).steps[0].answer, list.at(-1).reading)
  })
}
