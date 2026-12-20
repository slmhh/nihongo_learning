const base = [
  ['あいうえお', 'a i u e o'],
  ['かきくけこ', 'ka ki ku ke ko'],
  ['さしすせそ', 'sa shi su se so'],
  ['たちつてと', 'ta chi tsu te to'],
  ['なにぬねの', 'na ni nu ne no'],
  ['はひふへほ', 'ha hi fu he ho'],
  ['まみむめも', 'ma mi mu me mo'],
  ['や-ゆ-よ', 'ya - yu - yo'],
  ['らりるれろ', 'ra ri ru re ro'],
  ['わ---を', 'wa - - - wo'],
  ['ん----', 'n - - - -'],
]
const voiced = [
  ['がぎぐげご', 'ga gi gu ge go'],
  ['ざじずぜぞ', 'za ji zu ze zo'],
  ['だぢづでど', 'da ji zu de do'],
  ['ばびぶべぼ', 'ba bi bu be bo'],
  ['ぱぴぷぺぽ', 'pa pi pu pe po'],
]
const combos = [...'きしちにひみりぎじびぴ'].map((c, i) => {
  const stem = ['ky', 'sh', 'ch', 'ny', 'hy', 'my', 'ry', 'gy', 'j', 'by', 'py'][i]
  return [[...'ゃゅょ'].map((s) => c + s), ['a', 'u', 'o'].map((v) => stem + v).join(' ')]
})
export const toKata = (s) => [...s].map((ch) => String.fromCodePoint(ch.codePointAt(0) + 96)).join('')
export const groups = ['清音', '浊音 / 半浊音', '拗音']
export const tables = [base, voiced, combos].map((rows) =>
  rows.map(([letters, latin]) =>
    [...letters].map((h, i) => (h === '-' ? null : { h, k: toKata(h), r: latin.split(' ')[i] })),
  ),
)
export const kana = tables.flat(2).filter(Boolean)
export const kanaByChar = new Map(
  kana.flatMap((e) => [
    [e.h, e],
    [e.k, e],
  ]),
)
export const kanaFile = (c) => kanaByChar.get(c)?.h
export const lessonTitles = ['雨天出门', '出门找鞋', '在家里', '去车站', '进商店', '挑食物', '换个情境']
export const lessonChars = ['あかさ', 'くつえ', 'いす', 'きみち', 'せおし', '', '']
export const artIds = [8, 0, 1, 9, 2, 10, 3, 11, 4, 12, 5, 13]
