import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { catalog, initial, starter } from '../src/learning.js'
import levels from '../wordbooks/catalog.json' with { type: 'json' }
import { normalize, matches, romanize } from '../src/kanji/romaji.js'
import {
  advance,
  createRound,
  emptyGame,
  defaults,
  duration,
  pause,
  pools,
  questions,
  readings,
  resume,
  scores,
  submitAnswer,
} from '../src/kanji/game.js'

test('romaji accepts common Hepburn and keyboard spellings, including long vowels and small kana', () => {
  assert.equal(normalize(' ＳＵ ＳＨＩ '), 'sushi')
  for (const [kana, ...forms] of [
    ['すし', 'sushi', 'susi'],
    ['がっこう', 'gakkou', 'gakkō', 'gakko-', 'gaxtukou'],
    ['まっちゃ', 'matcha', 'maccha', 'mattya'],
    ['しゅくだい', 'shukudai', 'syukudai'],
    ['きって', 'kitte'],
    ['しんよう', "shin'you", 'sinnyou', 'SHIN’YŌ'],
    ['しんぶん', 'shinbun', 'shimbun', 'sinnbunn'],
    ['こんにちは', 'konnichiha', 'konnnitiha'],
    ['とうきょう', 'toukyou', 'tôkyô', 'tōkyō'],
    ['コーヒー', 'koohii', 'ko-hi-', 'kōhī'],
  ])
    for (const form of forms) assert.ok(matches(kana, form), form)
  for (const [kana, form] of [
    ['すし', '寿司'],
    ['すし', 'すし'],
    ['すし', 'sushii'],
    ['しんよう', 'shinyou'],
    ['きって', 'kite'],
    ['とうきょう', 'tokyo'],
    ['がっこう', 'gakou'],
    ['きょう', 'kiyou'],
  ])
    assert.equal(matches(kana, form), false, form)
  assert.equal(romanize('がっこう').text, 'gakkou')
  assert.equal(romanize('未知'), null)
})

test('all five levels have playable prompts and their displayed romaji round-trips', () => {
  for (const level of levels) {
    const book = JSON.parse(
      readFileSync(new URL('../wordbooks/' + level.file, import.meta.url), 'utf8'),
    )
    const list = catalog([book]).lists.get(book.book_id)
    const pure = questions(list, false),
      mixed = questions(list, true)
    assert.ok(pure.length > 300 && mixed.length > pure.length)
    assert.equal(new Set(mixed.map((q) => q.word)).size, mixed.length)
    for (const q of mixed)
      for (const c of readings(q)) {
        const form = romanize(c.reading).text
        assert.ok(matches(c.reading, form), q.word + ' ' + form)
      }
  }
})

test('one prompt per spelling, alternate readings score and any learned variant qualifies', () => {
  const list = [
    { word: '明日', reading: 'あした', key: 'a' },
    { word: '明日', reading: 'あす', key: 'b' },
    { word: '珈琲', reading: 'コーヒー', key: 'c' },
    { word: '時々', reading: 'ときどき', key: 'd' },
    { word: '食べる', reading: 'たべる', key: 'e' },
    { word: 'りんご', reading: 'りんご', key: 'f' },
    { word: '～人', reading: 'にん', key: 'g' },
    { word: '日', reading: '?', key: 'h' },
  ]
  const items = questions(list, false)
  assert.deepEqual(
    items.map((q) => q.word),
    ['明日', '珈琲', '時々'],
  )
  assert.equal(questions(list, true).length, 4)
  const p = initial()
  p.records.b = { due: '2030-01-01' }
  p.kanji = { ...emptyGame(), missed: ['a', 'b', 'e'] }
  const { learned, missed } = pools(items, p.records, p.kanji.missed)
  assert.deepEqual(learned, [items[0]])
  assert.deepEqual(missed, learned)
  p.kanji.round = createRound(missed, starter, defaults, 0)
  submitAnswer(p, 0, 'myounichi', 'today', 7000)
  assert.deepEqual(p.kanji.round.answers[0], {
    status: 'right',
    input: 'myounichi',
    reading: 'みょうにち',
    retries: 0,
  })
  assert.deepEqual(p.kanji.missed, ['e'])
  assert.deepEqual(p.records, { b: { due: '2030-01-01' } })
})

test('timer freezes on pause, expires once, and keeps wrong answers for retry without scheduling', () => {
  const p = initial(),
    items = questions(catalog([starter]).lists.get(starter.book_id), true)
  p.kanji = emptyGame()
  const r = (p.kanji.round = createRound(items, starter, defaults, 0))
  assert.equal(r.items.length, 10)
  const answer = romanize(r.items[0].choices[0].reading).text
  pause(r, 5000, 'abc')
  submitAnswer(p, 0, answer, 'today', 16000)
  assert.equal(r.answers.length, 0)
  resume(r, 25000)
  assert.equal(r.draft, 'abc')
  assert.equal(r.deadline, 35000)
  submitAnswer(p, 0, answer, 'today', 35000)
  submitAnswer(p, 0, answer, 'today', 35001)
  assert.equal(r.answers[0].status, 'timeout')
  assert.deepEqual(p.dayLog.today, { answers: 1, correct: 0, seconds: 15 })
  advance(r, 0, 45000)
  assert.equal(r.deadline, 60000)
  assert.equal(r.draft, undefined)
  submitAnswer(p, 1, 'wrong', 'today', 47000)
  submitAnswer(p, 1, '', 'today', 60000)
  assert.equal(r.answers[1].status, 'timeout')
  assert.equal(r.answers[1].input, 'wrong')
  assert.equal(r.answers[1].retries, 1)
  assert.equal(p.kanji.missed.length, 2)
  p.kanji.round = createRound([r.items[0]], starter, defaults, 67000)
  submitAnswer(p, 0, answer, 'today', 68000)
  assert.deepEqual(p.kanji.missed, [r.items[1].keys[0]])
  assert.deepEqual(p.records, {})
  assert.deepEqual(scores(['right', 'right', 'wrong', 'right'].map((status) => ({ status }))), {
    streak: 1,
    best: 2,
    total: 310,
    correct: 3,
  })
})

test('multiple attempts share one deadline and award one result with the existing streak', () => {
  const p = initial()
  p.kanji = emptyGame()
  const items = questions(catalog([starter]).lists.get(starter.book_id), false)
  const r = (p.kanji.round = createRound(items, starter, { ...defaults, seconds: 10 }, 0))
  const word = (i) => romanize(r.items[i].choices[0].reading).text
  assert.equal(r.deadline, 10000)
  submitAnswer(p, 0, word(0), 'today', 3000)
  advance(r, 0, 5000)
  for (const now of [6000, 13000, 14500]) {
    submitAnswer(p, 1, 'xxx', 'today', now)
    advance(r, 1, now)
    assert.equal(r.index, 1)
    assert.equal(r.deadline, 15000)
    assert.equal(r.answers.length, 1)
    assert.equal(p.dayLog.today.answers, 1)
    assert.deepEqual(p.kanji.missed, [])
  }
  submitAnswer(p, 1, word(1), 'today', 14999)
  submitAnswer(p, 1, '', 'today', 15000)
  assert.equal(r.answers[1].retries, 3)
  assert.deepEqual(scores(r.answers), { total: 210, correct: 2, best: 2, streak: 2 })
  assert.deepEqual(p.dayLog.today, { seconds: 12, answers: 2, correct: 2 })
  pause(r, 15001)
  advance(r, 1, 16500)
  assert.equal(r.index, 1)
  resume(r, 18000)
  assert.equal(r.deadline, null)
  advance(r, 1, 20000)
  submitAnswer(p, 1, '', 'today', 20500)
  assert.equal(r.index, 2)
  assert.equal(r.deadline, 30000)
  assert.equal(r.retries, undefined)
  assert.equal(r.lastGuess, undefined)
})

test('old untimed rounds resume with a fresh timer, old timed rounds keep their time', () => {
  for (const timed of [true, false]) {
    const settings = { scope: 'all', mixed: false, timed }
    assert.equal(duration(settings), 15)
    const r = {
      settings,
      items: [{}, {}],
      index: 0,
      answers: [],
      startedAt: 1000,
      deadline: timed ? 16000 : null,
    }
    pause(r, 6000, 'kyo')
    resume(r, 10000)
    assert.equal(r.draft, 'kyo')
    assert.equal(r.deadline, timed ? 20000 : 25000)
    assert.equal(r.startedAt, timed ? 5000 : 10000)
    resume(r, 12000)
    assert.equal(r.deadline, timed ? 20000 : 25000)
  }
})
