import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, statSync } from 'node:fs'
import { parseBook, preview, readBook, maxBytes } from '../src/wordbook.js'
import { kana, tables } from '../src/kana.js'
import {
  initial,
  starter,
  lessons,
  catalog,
  plusDays,
  courseRun,
  reviewRun,
  dueKeys,
  answer,
  next,
  schedule,
  start,
  markHint,
} from '../src/learning.js'
const text = (name) => readFileSync('wordbooks/' + name, 'utf8').replace(/^\uFEFF/, '')
const { cards } = catalog([starter])
const today = '2026-12-31'
const entry = starter.entries[0]
const example = (entries) => JSON.stringify({ ...starter, entries })
const single = (fields) => example([{ ...entry, confusable_ids: undefined, ...fields }])
const book = (fields) => preview(single(fields), 'json', [])
test('published N5 book imports beside the starter and can be reimported without changes', () => {
  const json = text('jlpt-n5-v1.json')
  const first = preview(json, 'json', [starter])
  assert.equal(first.added, 860)
  assert.equal(new Set(first.book.entries.map((e) => e.lesson)).size, 43)
  assert.deepEqual(first.warnings, [])
  assert.ok(first.book.entries.every((e) => e.pos && e.example_ja && e.example_zh))
  const again = preview(json, 'json', [starter, first.book])
  assert.equal(again.unchanged, first.added)
  assert.equal(again.added + again.updated, 0)
})
test('both v1 formats produce the same cards, second import is a no-op', () => {
  const csv = preview(text('starter-v1.csv'), 'csv', [])
  assert.deepEqual(csv.book, starter)
  assert.equal(csv.added, 12)
  const second = preview(text('starter-v1.json'), 'json', [csv.book])
  assert.equal(second.unchanged, 12)
  assert.equal(second.updated + second.added, 0)
  assert.equal(preview(text('template-v1.csv'), 'csv', []).added, 2)
})
test('CSV permits BOM, CRLF, literal quotes, empty lines and NFC', async () => {
  const csv =
    '\ufeffid,word,reading,meaning,version,book_id,book_title,tags,note\r\n\r\nw001,学校,か\u3099っこう,学校,1,abc,课程,入门 | 学习,"a, ""b"""\r\n'
  const result = await readBook(new File([csv], 'a.CSV'), [])
  const [c] = result.book.entries
  assert.equal(c.reading, 'がっこう')
  assert.equal(c.note, 'a, "b"')
  assert.deepEqual(c.tags, ['入门', '学习'])
  assert.throws(() => parseBook(csv.slice(1).replace('学校,1', '学校,01'), 'csv'), /第 3 行/)
})
test('reject malformed data before merging', async () => {
  await assert.rejects(readBook({ size: maxBytes + 1 }, []), /10 MiB/)
  await assert.rejects(readBook(new File([new Uint8Array([0xff, 0xfe])], 'f.csv'), []), /UTF-8/)
  for (const invalid of [
    { reading: 'asa' },
    { reading: 'ｱｻ' },
    { reading: null },
    { id: '001' },
    { example_zh: undefined },
    { meaning: ' ' },
    { lesson: '1' },
    { audio_url: 'https://name@host/a' },
    { image_url: 'http://host' },
    { pos: 'a\nb' },
    { tags: ['xx', ' xx '] },
    { unknown: true },
    { confusable_ids: ['w001'] },
    { confusable_ids: ['missing'] },
  ]) {
    assert.throws(() => book(invalid), JSON.stringify(invalid))
  }
  for (const s of ['{"word":1,"word":2}', '{"id":1,"\\u0069d":2}'])
    assert.throws(() => parseBook(s, 'json'), /重复/)
  assert.equal(book({ note: 'a { "id": x } }' }).added, 1)
  assert.throws(() => preview(example([entry, entry]), 'json', []), /重复/)
  assert.throws(
    () => preview(text('template-v1.csv').replace('1,my-first', '1,other'), 'csv', []),
    /不一致/,
  )
})
test('only supplied fields change, existing references survive; never repurpose an ID', () => {
  const update = { id: 'w002', word: '傘', reading: 'かさ', meaning: '雨伞' }
  const r = preview(example([update]), 'json', [starter])
  assert.equal(r.updated, 1)
  assert.deepEqual(r.book.entries[1], { ...starter.entries[1], meaning: '雨伞' })
  assert.equal(r.book.entries.length, 12)
  assert.throws(() => preview(example([{ ...update, reading: 'あさ' }]), 'json', [starter]), /冲突/)
  assert.equal(
    preview(example([{ ...update, id: 'w999', meaning: '伞' }]), 'json', [starter]).warnings.length,
    1,
  )
})
test('all kana, course recordings and 7 lessons are complete', () => {
  assert.equal(tables[0].flat().filter(Boolean).length, 46)
  for (const n of [...kana.map((k) => k.h), ...starter.entries.map((c) => c.reading), 'あし'])
    assert.ok(statSync('public/audio/' + n + '.mp3').size > 500)
  const p = initial()
  for (const lesson of lessons) {
    start(p, courseRun(lesson, cards, p, today))
    while (p.runs.length) {
      const s = p.runs[0],
        q = s.steps[s.index]
      if (q.answer) answer(p, q.answer, today, true)
      next(p, today)
    }
  }
  assert.equal(p.lessons.length, 7)
  assert.equal(Object.keys(p.seen).length, 14)
  assert.equal(Object.keys(p.records).length, 12)
  assert.equal(dueKeys(p, today).length, 0)
  assert.equal(dueKeys(p, '2027-01-01').length, 12)
})
test('calendar spacing and lapse reset on actual local answer date', () => {
  let r = schedule(null, true, today)
  assert.equal(r.due, '2027-01-01')
  r = schedule(r, true, '2027-01-05')
  assert.equal(r.due, '2027-01-08')
  r = schedule(r, true, r.due)
  assert.equal(r.due, '2027-01-15')
  r = schedule(r, false, r.due)
  assert.equal(r.due, '2027-01-16')
  assert.equal(plusDays('2028-02-28', 1), '2028-02-29')
})
test('6-card review, lookup hint, deferred debrief, retry and free practice', () => {
  const p = initial()
  for (const key of cards.keys()) p.records[key] = schedule(null, true, '2026-12-30')
  start(p, reviewRun(dueKeys(p, today), cards))
  const s = p.runs[0],
    first = s.steps[0]
  markHint(p, first.key, today)
  for (let i = 0; i < 6; i++) {
    answer(p, s.steps[s.index].answer, today)
    assert.equal(s.feedback, null)
  }
  assert.equal(s.steps[s.index].type, 'debrief')
  assert.equal(dueKeys(p, today).length, 6)
  assert.equal(p.records[first.key].due, '2027-01-01')
  assert.equal(p.records[s.steps[1].key].due, '2027-01-03')
  const before = structuredClone(p.records)
  next(p, today)
  assert.ok(s.steps[s.index].retry)
  answer(p, first.answer, today)
  next(p, today)
  start(p, reviewRun([first.key], cards, true))
  answer(p, '', today)
  next(p, today)
  answer(p, first.answer, today)
  next(p, today)
  assert.deepEqual(p.records, before)
  assert.equal(p.history[0].answers.length, 1)
})
