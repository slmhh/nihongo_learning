import { shuffle } from '../learning.js'
import { hiragana, matches, romanize } from './romaji.js'

// Bare prompts have no sentence or translation to distinguish senses.
// Accept these readings even before the learner has opened the other levels.
// prettier-ignore
const alternatives = {
  日本:'にほん 日本|にっぽん 日本', 今日:'きょう 今天|こんにち 如今', 昨日:'きのう 昨天|さくじつ 昨日（郑重）',
  明日:'あした 明天|あす 明天|みょうにち 明日（郑重）', 一昨日:'おととい 前天|いっさくじつ 前天',
  明後日:'あさって 后天|みょうごにち 后天', 一昨年:'おととし 前年|いっさくねん 前年',
  一日:'いちにち 一天|ついたち 一号', 私:'わたし 我|わたくし 我（郑重）',
  人:'ひと 人|にん 人数单位|じん 表示国籍等', 方:'かた 人、方向|ほう 方面',
  何:'なん 什么|なに 什么', 君:'きみ 你|くん 称呼后缀', 七:'なな 七|しち 七',
  四:'よん 四|し 四|よ 四', 九:'きゅう 九|く 九', 十:'じゅう 十|とお 十个',
  時:'じ 时刻单位|とき 时候', 分:'ふん 分钟|ぶ 成、分|ぶん 份额',
  月:'つき 月亮|がつ 月份|げつ 月、星期一', 紙:'かみ 纸|し 纸、报纸',
  色:'いろ 颜色|しょく 色彩', 上:'うえ 上面|かみ 上游|じょう 上等',
  中:'なか 里面|じゅう 整个|ちゅう 中、正在', 間:'あいだ 之间|かん 期间|ま 间隔',
  角:'かど 拐角|つの 角|かく 角度', 空:'そら 天空|から 空的|くう 空中',
  度:'たび 每次|ど 度数', 名:'な 名字|めい 人数单位', 場:'ば 场所|じょう 场地',
  品:'しな 物品|ひん 品格', 表:'おもて 正面|ひょう 表格', 街:'まち 街道|がい 街区',
  島:'しま 岛屿|とう 岛', 描く:'かく 画|えがく 描绘', 主:'ぬし 主人|おも 主要|しゅ 主人',
  抱く:'だく 抱|いだく 怀有', 市場:'いちば 集市|しじょう 市场', 注ぐ:'そそぐ 注入|つぐ 斟、倒',
  生物:'せいぶつ 生物|なまもの 生鲜食品', 高:'たか 数量、金额|こう 高中',
  帯:'おび 腰带|たい 地带', 質:'しつ 质量|しち 抵押品|たち 性质',
  縁:'えん 缘分|ふち 边缘', 年月:'ねんげつ 岁月|としつき 岁月',
  脅かす:'おどかす 吓唬|おびやかす 威胁', 罰:'ばつ 惩罚|ばち 报应',
  家:'いえ 家|うち 自己家', 人気:'にんき 人气|ひとけ 人的气息',
  行く:'いく 去|ゆく 去', 開く:'あく 开着|ひらく 打开', 止める:'とめる 使停止|やめる 停止做',
  生:'なま 生的|せい 生命', 大人:'おとな 成年人|たいじん 德高望重的人',
}

export const limit = 10
export const durations = [10, 15, 30]
export const defaults = { scope: 'all', mixed: false, seconds: 15 }
// Previously saved games had a timed flag instead of a duration.
export function duration(settings) {
  return durations.includes(settings.seconds) ? settings.seconds : defaults.seconds
}
export const emptyGame = () => ({ missed: [], best: 0, settings: defaults, round: null })

export function questions(list, mixed) {
  const grouped = new Map()
  for (const card of list) {
    const { word, reading, meaning, key } = card
    if (!/\p{Script=Han}/u.test(word)) continue
    if (!(mixed ? /^[\p{Script=Han}々ぁ-ゖァ-ヺー]+$/u : /^[\p{Script=Han}々]+$/u).test(word))
      continue
    if (!romanize(reading)) continue
    if (!grouped.has(word)) grouped.set(word, { word, keys: [], choices: [] })
    const q = grouped.get(word)
    q.keys.push(key)
    if (!q.choices.some((x) => hiragana(x.reading) === hiragana(reading)))
      q.choices.push({ reading, meaning })
  }
  return [...grouped.values()]
}

export function readings(q) {
  const choices = [...q.choices]
  if (Object.hasOwn(alternatives, q.word)) {
    for (const item of alternatives[q.word].split('|')) {
      const [reading, meaning] = item.split(' ')
      if (!choices.some((x) => hiragana(x.reading) === reading)) choices.push({ reading, meaning })
    }
  }
  return choices
}

export function pools(items, records, missed) {
  const mistakes = new Set(missed)
  return {
    all: items,
    learned: items.filter((q) => q.keys.some((k) => records[k])),
    missed: items.filter((q) => q.keys.some((k) => mistakes.has(k))),
  }
}

export function createRound(items, book, settings, now) {
  return {
    book: book.book_id,
    title: book.book_title,
    settings,
    items: shuffle(items).slice(0, limit),
    index: 0,
    answers: [],
    startedAt: now,
    deadline: now + duration(settings) * 1000,
  }
}

export function scores(answers) {
  let streak = 0,
    best = 0,
    correct = 0,
    total = 0
  for (const a of answers) {
    if (a.status === 'right') {
      correct++
      total += 100 + 10 * streak
      best = Math.max(best, ++streak)
    } else streak = 0
  }
  return { streak, best, correct, total }
}

export function submitAnswer(p, index, input, today, now) {
  const game = p.kanji,
    r = game?.round
  if (
    !r ||
    r.paused ||
    r.index !== index ||
    r.answers[index] ||
    !r.items[index] ||
    r.deadline == null
  )
    return
  const q = r.items[index]
  const late = now >= r.deadline
  const hit = !late && readings(q).find((x) => matches(x.reading, input))
  delete r.draft
  if (!late && !hit) {
    r.retries = (r.retries || 0) + 1
    r.lastGuess = input
    return
  }
  r.answers.push({
    status: hit ? 'right' : 'timeout',
    input: input || r.lastGuess || '',
    reading: hit?.reading || q.choices[0].reading,
    retries: r.retries || 0,
  })
  delete r.retries
  delete r.lastGuess
  r.deadline = null
  game.missed = game.missed.filter((k) => !q.keys.includes(k))
  if (!hit) game.missed.push(q.keys[0])
  game.best = Math.max(game.best, scores(r.answers).best)
  // This is an independent drill. Never move a scheduled review or mark a word learned.
  const log = (p.dayLog[today] ??= { seconds: 0, answers: 0, correct: 0 })
  log.answers++
  log.seconds += Math.max(0, Math.min(duration(r.settings), Math.floor((now - r.startedAt) / 1000)))
  if (hit) log.correct++
}

export function advance(r, index, now) {
  if (!r || r.paused || r.index !== index || !r.answers[index]) return
  r.index++
  r.startedAt = now
  delete r.draft
  if (r.index < r.items.length) r.deadline = now + duration(r.settings) * 1000
}

export function pause(r, now, draft = '') {
  if (r.paused || r.index === r.items.length) return
  if (r.deadline !== null) {
    r.remaining = Math.max(0, r.deadline - now)
    r.deadline = null
  }
  r.draft = draft
  r.pausedAt = now
  r.paused = true
}

export function resume(r, now) {
  if (r.paused) {
    r.startedAt += now - r.pausedAt
    delete r.pausedAt
    r.paused = false
  }
  if (r.deadline == null && !r.answers[r.index] && r.items[r.index]) {
    // Bring paused and active untimed rounds from the previous version forward.
    if (r.remaining == null) r.startedAt = now
    r.deadline = now + (r.remaining ?? duration(r.settings) * 1000)
    delete r.remaining
  }
}
