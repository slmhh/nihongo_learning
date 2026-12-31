import { kanaByChar } from '../kana.js'

// prettier-ignore
const extra = {
  'し':'si', 'ち':'ti', 'つ':'tu', 'ふ':'hu', 'じ':'zi', 'ぢ':'di zi', 'づ':'du', 'を':'o',
  'しゃ':'sya', 'しゅ':'syu', 'しょ':'syo',
  'ちゃ':'tya cya', 'ちゅ':'tyu cyu', 'ちょ':'tyo cyo',
  'じゃ':'jya zya', 'じゅ':'jyu zyu', 'じょ':'jyo zyo',
  'ぢゃ':'ja dya', 'ぢゅ':'ju dyu', 'ぢょ':'jo dyo',
  'ふぁ':'fa', 'ふぃ':'fi', 'ふぇ':'fe', 'ふぉ':'fo', 'ふゅ':'fyu',
  'うぃ':'wi', 'うぇ':'we', 'うぉ':'wo', 'しぇ':'she sye', 'じぇ':'je jye zye',
  'ちぇ':'che tye cye', 'てぃ':'ti thi', 'でぃ':'di dhi', 'とぅ':'tu twu', 'どぅ':'du dwu',
  'てゅ':'tyu thyu', 'でゅ':'dyu dhyu', 'いぇ':'ye', 'つぁ':'tsa', 'つぃ':'tsi', 'つぇ':'tse', 'つぉ':'tso',
  'ゔ':'vu', 'ゔぁ':'va', 'ゔぃ':'vi', 'ゔぇ':'ve', 'ゔぉ':'vo', 'ゔゅ':'vyu',
  'くぁ':'kwa qa', 'ぐぁ':'gwa', 'くゎ':'kwa', 'ぐゎ':'gwa',
  'ぁ':'xa la','ぃ':'xi li','ぅ':'xu lu','ぇ':'xe le','ぉ':'xo lo',
  'ゃ':'xya lya','ゅ':'xyu lyu','ょ':'xyo lyo','ゎ':'xwa lwa','ゐ':'wi','ゑ':'we','ゕ':'ka','ゖ':'ke',
}
const syllables = new Map()
for (const [h, { r }] of kanaByChar) syllables.set(h, [r])
for (const [h, alternatives] of Object.entries(extra)) {
  syllables.set(h, [...(syllables.get(h) || []), ...alternatives.split(' ')])
}

export function normalize(input) {
  return input
    .normalize('NFKC')
    .toLowerCase()
    .normalize('NFD')
    .replace(/([aiueo])[\u0304\u0302]/g, '$1-')
    .replace(/[’‘]/g, "'")
    .replace(/\s+/g, '')
}

export const hiragana = (s) =>
  s.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 96))

// The first spelling of each mora is the one displayed after answering.
// Keep alternatives local to each mora, including its gemination and vowel length.
export function romanize(reading) {
  const s = hiragana(reading)
  const parts = []
  let vowel,
    double = false
  for (let i = 0; i < s.length; i++) {
    const c = s[i]
    if (c === 'っ') {
      if (double || i === s.length - 1) return null
      double = true
      continue
    }
    const pair = s.slice(i, i + 2)
    let options
    if (c === 'ー') {
      if (!vowel) return null
      options = [vowel, '-']
    } else if (c === 'ん') {
      const next = s[i + 1] || ''
      options = /^[あいうえおやゆよ]/.test(next) ? ["n'", 'nn'] : ['n', 'nn', "n'"]
      if (/^[ばびぶべぼぱぴぷぺぽまみむめも]/.test(next)) options.push('m')
    } else if (pair.length === 2 && syllables.has(pair)) {
      options = syllables.get(pair)
      i++
    } else {
      options = syllables.get(c)
      if (!options) return null
      const v = options[0]
      if (v === vowel || (vowel === 'o' && v === 'u') || (vowel === 'e' && v === 'i'))
        options = [...options, '-']
    }
    if (double) {
      if (!/^[bcdfghjkmprstvwz]/.test(options[0])) return null
      const doubled = options.map((r) => r[0] + r)
      if (options[0].startsWith('ch')) doubled.unshift('t' + options[0])
      options = [...doubled, ...options.flatMap((r) => ['xtu' + r, 'ltu' + r, 'xtsu' + r])]
      double = false
    }
    vowel = options[0].match(/[aiueo]$/)?.[0]
    parts.push(options)
  }
  return parts.length ? { text: parts.map((o) => o[0]).join(''), parts } : null
}

// An apostrophe or doubled n distinguishes んあ from な. Match the whole input,
// retaining both possible offsets where a spelling is also a prefix (n / nn).
export function matches(reading, input) {
  const romaji = romanize(reading)
  if (!romaji) return false
  const value = normalize(input)
  let offsets = new Set([0])
  for (const choices of romaji.parts) {
    const next = new Set()
    for (const i of offsets)
      for (const r of choices) if (value.startsWith(r, i)) next.add(i + r.length)
    if (!next.size) return false
    offsets = next
  }
  return offsets.has(value.length)
}
