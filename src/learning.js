import starter from '../wordbooks/starter-v1.json' with { type: 'json' }
import { kanaByChar, lessonChars, lessonTitles, artIds } from './kana.js'

export { starter }
export const firstBook = starter.book_id
export const cardKey = (id, word) => id + '/' + word
export const illustrations = Object.fromEntries(
  starter.entries.map((e, i) => [cardKey(firstBook, e.id), artIds[i]]),
)
export const lessons = lessonTitles.map((title, i) => ({
  title,
  number: i + 1,
  chars: [...lessonChars[i]],
  keys: starter.entries.filter((e) => e.lesson === i + 1).map((e) => cardKey(firstBook, e.id)),
}))

export function initial() {
  return {
    book: firstBook,
    exams: {},
    activeExam: null,
    kanji: null,
    muted: false,
    allowMedia: false,
    seen: {},
    lessons: [],
    runs: [],
    records: {},
    hints: {},
    notes: {},
    listening: [],
    history: [],
    dayLog: {},
  }
}
export function day(date = new Date()) {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((v) => String(v).padStart(2, '0'))
    .join('-')
}
export function plusDays(date, n) {
  const d = new Date(date + 'T12:00:00')
  d.setDate(d.getDate() + n)
  return day(d)
}
export const shortDate = (date) =>
  date ? `${Number(date.slice(5, 7))}月${Number(date.slice(8))}日` : ''
export const shuffle = (input) => {
  const arr = [...input]
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[arr[j], arr[i]] = [arr[i], arr[j]]
  }
  return arr
}
export function catalog(books) {
  const cards = new Map(),
    lists = new Map()
  for (const b of books) {
    const list = b.entries
      .map((e) => ({ ...e, key: cardKey(b.book_id, e.id), book: b.book_id }))
      .sort((a, b) => (a.lesson ?? Infinity) - (b.lesson ?? Infinity))
    const prompts = new Map()
    for (const c of list) {
      if (!prompts.has(c.meaning)) prompts.set(c.meaning, new Set())
      prompts.get(c.meaning).add(c.reading)
      cards.set(c.key, c)
    }
    for (const c of list) c.ambiguous = prompts.get(c.meaning).size > 1
    lists.set(b.book_id, list)
  }
  return { lists, cards }
}

export const dueKeys = (p, today) =>
  Object.keys(p.records)
    .filter((k) => p.records[k].due <= today)
    .sort((a, b) => p.records[a].due.localeCompare(p.records[b].due))
export function schedule(previous, ok, today) {
  const stage = previous && ok ? Math.min(2, previous.stage + 1) : 0
  return {
    stage,
    due: plusDays(today, [1, 3, 7][stage]),
    last: today,
    learned: previous?.learned || today,
    wrong: !ok,
    misses: (previous?.misses || 0) + Number(!ok),
  }
}
function batch(id, title, mode, steps, lesson = 0) {
  return {
    id,
    title,
    mode,
    lesson,
    steps,
    index: 0,
    text: '',
    hint: false,
    feedback: null,
    answers: [],
    seconds: 0,
  }
}
function spelling(card, pool = '', retry = false) {
  const chars = [...new Set(card.reading)]
  const distractors = shuffle([...new Set(pool)].filter((c) => !chars.includes(c)))
  const tiles = shuffle([...chars, ...distractors.slice(0, Math.max(0, Math.min(3, 6 - chars.length)))])
  return { type: 'spell', key: card.key, answer: card.reading, tiles, retry }
}
function poolFor(list) {
  return list.map((c) => c.reading).join('')
}
function sounds(chars, style = 'listen') {
  return shuffle(chars).map((c) => {
    const roman = kanaByChar.get(c).r
    const seen = new Set([roman === 'wo' ? 'o' : roman])
    const others = shuffle(chars).filter((k) => {
      const r = kanaByChar.get(k).r
      const key = r === 'wo' ? 'o' : r
      if (seen.has(key)) return false
      seen.add(key)
      return true
    })
    return { type: style, answer: c, options: shuffle([c, ...others.slice(0, 3)]) }
  })
}

export const kanaRun = (chars, style, label) =>
  batch('kana', label, 'kana', sounds(chars, style).slice(0, 10))
export function courseRun(lesson, cards, p, today) {
  const { number, chars, title, keys } = lesson
  const steps = []
  if (number === 7) {
    const list = lessons.slice(0, 6).map((l) => {
      const options = shuffle(l.keys)
      return cards.get(options.find((k) => p.records[k]?.last !== today) || options[0])
    })
    steps.push(...shuffle(list).map((c) => spelling(c, poolFor(list))), {
      type: 'transfer',
      answer: 'あし',
      tiles: shuffle('しさいあ'),
    })
  } else {
    const list = keys.map((k) => cards.get(k))
    const pool = lessonChars.slice(0, number).join('')
    if (chars.length) steps.push({ type: 'intro', chars }, ...sounds(chars))
    const target = list[number === 2 ? 0 : 1]
    steps.push(
      ...list.map((c) => ({ type: 'study', key: c.key })),
      ...shuffle(list).map((c) => spelling(c, pool)),
      {
        type: number === 3 ? 'hearWord' : 'label',
        key: target.key,
        options: shuffle(list.map((c) => c.reading)),
        answer: target.reading,
      },
    )
  }
  return batch('lesson-' + number, title, 'course', steps, number)
}
export function studyRun(book, list) {
  const group = list.slice(0, 5)
  const steps = []
  for (let i = 0; i < group.length; i += 2) {
    const pair = group.slice(i, i + 2)
    steps.push(
      ...pair.map((c) => ({ type: 'study', key: c.key })),
      ...shuffle(pair).map((c) => spelling(c, poolFor(group))),
    )
  }
  return batch('learn-' + book.book_id, book.book_title, 'learn', steps)
}
export function reviewRun(keys, cards, free = false, title) {
  const group = shuffle(keys.slice(0, 6)).map((k) => cards.get(k))
  const steps = group.map((c) => spelling(c, poolFor(group)))
  if (!free) steps.push({ type: 'debrief' })
  return batch(
    free ? 'practice' : 'review',
    title || (free ? '自由练习' : '到期复习'),
    free ? 'free' : 'review',
    steps,
  )
}
export function markHint(p, key, today) {
  if (p.records[key]?.due <= today) p.hints[key] = today
}
export function listenLater(p, c) {
  if (!p.listening.includes(c)) p.listening.push(c)
}
export function start(p, session) {
  const existing = p.runs.find((s) => s.id === session.id)
  p.runs = [existing || session, ...p.runs.filter((s) => s.id !== session.id)]
}
export function spend(p, seconds, today) {
  if (!p.runs[0]) return
  p.runs[0].seconds += seconds
  const log = (p.dayLog[today] ??= { seconds: 0, answers: 0, correct: 0 })
  log.seconds += seconds
}
function finish(p, s, today) {
  if (s.lesson && !p.lessons.includes(s.lesson)) p.lessons.push(s.lesson)
  p.history.unshift({
    day: today,
    title: s.title,
    answers: s.answers,
    seconds: s.seconds,
    mode: s.mode,
    lesson: s.lesson,
  })
  p.history = p.history.slice(0, 150)
  p.runs.shift()
}
export function next(p, today) {
  const s = p.runs[0],
    step = s.steps[s.index]
  if (step.type === 'intro') for (const c of step.chars) p.seen[c] = true
  if (step.type === 'study') markHint(p, step.key, today)
  s.index++
  Object.assign(s, { feedback: null, hint: false, text: '', played: false })
  if (s.index === s.steps.length) finish(p, s, today)
}

// Only the first spelling submission of a new word or a scheduled review
// can change its due date. Free drills, lesson replays and retries never do.
export function answer(p, chosen, today, listen = false, skip = false) {
  const s = p.runs[0],
    q = s.steps[s.index]
  if (s.feedback || !q?.answer) return
  const key = q.key
  const hinted = s.hint || (s.mode === 'review' && p.hints[key] === today)
  const correct = chosen === q.answer
  const ok = !!(correct && !hinted)
  const result = { key, expected: q.answer, chosen, correct, hinted, ok, type: q.type, skip }
  if (['listen', 'transfer', 'hearWord'].includes(q.type)) {
    if (!listen || skip) listenLater(p, q.answer)
    else p.listening = p.listening.filter((x) => x !== q.answer)
    if (q.type === 'listen' && !skip) p.seen[q.answer] = true
    result.silent = !listen
  }
  if (q.type === 'recognize') p.seen[q.answer] = true
  if (!q.retry) {
    s.answers.push(result)
    if (!skip) {
      const log = (p.dayLog[today] ??= { seconds: 0, answers: 0, correct: 0 })
      log.answers++
      log.correct += Number(ok)
    }
    if (q.type === 'spell') {
      const prev = p.records[key]
      if (
        (['learn', 'course'].includes(s.mode) && s.lesson !== 7 && !prev) ||
        (s.mode === 'review' && prev?.due <= today)
      ) {
        p.records[key] = schedule(prev, ok, today)
        delete p.hints[key]
      }
      if (!ok) {
        const retry = { ...q, tiles: shuffle(q.tiles), retry: true }
        if (s.mode === 'review') s.steps.push(retry)
        else s.steps.splice(s.index + 2, 0, retry)
      }
      if (s.mode === 'review') return next(p, today)
    }
  }
  s.feedback = result
}
