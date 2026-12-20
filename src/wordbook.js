import Ajv from 'ajv/dist/2020.js'
import schema from '../wordbooks/wordbook-v1.schema.json' with { type: 'json' }

const validate = new Ajv({ strict: false }).compile(schema)
const meta = ['version', 'book_id', 'book_title']
const required = [...meta, ...schema.$defs.entry.required]
const fields = new Set([...meta, ...Object.keys(schema.$defs.entry.properties)])
const clean = (value) => value.trim().normalize('NFC')
const fail = (message) => {
  throw new Error(message)
}
export const maxBytes = 10 * 1024 * 1024

// JSON.parse keeps the last key. Inspect the original, already syntax-checked
// token stream as well, so "id" and "\u0069d" cannot silently overwrite.
function parseJson(text) {
  let book
  try {
    book = JSON.parse(text)
  } catch (error) {
    fail('JSON 语法错误，请检查引号、逗号和括号。' + error.message)
  }
  const stack = []
  for (const token of text.matchAll(/"(?:\\.|[^"\\])*"(\s*:)?|[{}]/g)) {
    if (token[0] === '{') stack.push(new Set())
    else if (token[0] === '}') stack.pop()
    else if (token[1]) {
      const name = JSON.parse(token[0].slice(0, -1))
      if (stack.at(-1).has(name))
        fail(
          `JSON 第 ${text.slice(0, token.index).split('\n').length} 行，字段 ${name} 重复，请只保留一个。`,
        )
      stack.at(-1).add(name)
    }
  }
  return book
}

function csvCells(line, number) {
  const cells = []
  const invalid = () => fail(`CSV 第 ${number} 行，双引号格式有误。请用两个双引号转义，不可跨行。`)
  let pos = 0
  while (true) {
    let value = ''
    if (line[pos] === '"') {
      pos++
      while (true) {
        if (pos >= line.length) invalid()
        const ch = line[pos++]
        if (ch !== '"') value += ch
        else if (line[pos] === '"') {
          value += '"'
          pos++
        } else break
      }
      if (pos < line.length && line[pos] !== ',') invalid()
    } else {
      while (pos < line.length && line[pos] !== ',') {
        if (line[pos] === '"') invalid()
        value += line[pos++]
      }
    }
    cells.push(value)
    if (pos >= line.length) return cells
    pos++
  }
}

function parseCsv(text, numbers) {
  if (/\r(?!\n)/.test(text)) fail('CSV 请使用 LF 或 CRLF 换行。')
  const lines = text.split(/\r?\n/)
  const header = csvCells(lines[0], 1)
  for (const [i, name] of header.entries()) {
    if (!fields.has(name)) fail(`CSV 第 1 行，未知列「${name}」，请核对表头。`)
    if (header.indexOf(name) !== i) fail(`CSV 第 1 行，${name} 重复，请移除多余列。`)
  }
  for (const name of required) if (!header.includes(name)) fail('CSV 第 1 行，请补上必填列 ' + name)
  const book = { entries: [] }
  for (let i = 1; i < lines.length; i++) {
    if (lines[i] === '') continue
    const where = 'CSV 第 ' + (i + 1) + ' 行，'
    const values = csvCells(lines[i], i + 1)
    if (values.length !== header.length)
      fail(where + `应有 ${header.length} 列，实际 ${values.length} 列，请检查逗号。`)
    const entry = {}
    for (const [j, name] of header.entries()) {
      let v = clean(values[j])
      if (!v) {
        if (required.includes(name)) fail(where + name + ' 不能为空。')
        continue
      }
      if (name === 'version' || name === 'lesson') {
        if (!/^[1-9][0-9]*$/.test(v)) fail(where + name + ' 须填写没有前导零的正整数。')
        v = Number(v)
      }
      if (name === 'tags' || name === 'confusable_ids') v = v.split('|').map(clean)
      if (meta.includes(name)) {
        if (numbers.length && v !== book[name]) fail(where + name + ' 与本书首条记录不一致。')
        book[name] = v
      } else entry[name] = v
    }
    numbers.push(i + 1)
    book.entries.push(entry)
    if (numbers.length > 20000) fail('文件超过 20,000 词，请分批导入。')
  }
  return book
}

function explain(error, loc) {
  const { instancePath, keyword, params: p } = error
  const parts = instancePath.split('/').slice(1)
  let where = '词书'
  if (parts[0] === 'entries' && parts.length >= 2) {
    where = loc(Number(parts[1]))
    parts.splice(0, 2)
  }
  const field = parts.join('.') || p.missingProperty || p.additionalProperty || ''
  const rules = {
    required: '缺少必填字段，请补充。',
    additionalProperties: '未知字段，请核对名称。',
    dependentRequired: '日文例句和中文翻译必须成对提供。',
    type: `类型错误，应为 ${{ array: '数组', integer: '整数', string: '文本', object: '对象' }[p.type]}。`,
    const: '不支持此版本，version 必须为整数 1。',
    uniqueItems: '不能有重复项。',
    minimum: '最小值为 ' + p.limit,
    maximum: '最大值为 ' + p.limit,
    minLength: '文本不能为空。',
    maxLength: '文本不能超过 ' + p.limit + ' 字。',
    minItems: '至少需要一项。',
    maxItems: '最多允许 ' + p.limit + ' 项。',
    pattern:
      field === 'reading'
        ? '请填写单个全角假名读音，如「かさ」。'
        : /(^id|book_id|confusable_ids)/.test(field)
          ? '编号须以小写字母开头，只能含小写字母、数字、短横线和下划线。'
          : field.endsWith('_url')
            ? '请填写有效的 HTTPS 网址。'
            : '含有不支持的字符，请核对格式。',
  }
  return where + ' ' + field + '，' + (rules[keyword] || '请检查字段格式。')
}

export function parseBook(text, format) {
  if (!['csv', 'json'].includes(format)) fail('请选择 CSV 或 JSON 文件。')
  const numbers = []
  const loc = (i) => (format === 'csv' ? 'CSV 第 ' + numbers[i] + ' 行' : `entries[${i}]`)
  if (!text.trim()) fail('文件为空，请先填写词条。')
  const book = format === 'csv' ? parseCsv(text, numbers) : parseJson(text)
  for (const obj of [book, ...(Array.isArray(book?.entries) ? book.entries : [])]) {
    if (!obj || typeof obj !== 'object') continue
    for (const key of Object.keys(obj)) {
      const val = obj[key]
      if (typeof val === 'string') obj[key] = clean(val)
      else if (Array.isArray(val) && key !== 'entries')
        obj[key] = val.map((x) => (typeof x === 'string' ? clean(x) : x))
    }
  }
  if (!validate(book)) fail(explain(validate.errors[0], loc))
  const seen = new Map()
  for (const [i, e] of book.entries.entries()) {
    if (seen.has(e.id)) fail(`${loc(i)} 的 id 与 ${loc(seen.get(e.id))} 重复，请更换编号 ${e.id}。`)
    seen.set(e.id, i)
    for (const k of ['audio_url', 'image_url'])
      if (e[k]) {
        let url
        try {
          url = new URL(e[k])
        } catch {
          /* checked below */
        }
        if (
          !url?.hostname ||
          url.username ||
          url.password ||
          e[k].includes('\\') ||
          /^https:\/\/[^/?#]*@/.test(e[k])
        )
          fail(loc(i) + ' ' + k + '，请填写不带账号密码的完整 HTTPS 地址。')
      }
  }
  return { book, loc }
}

// Preview is a pure operation. Only commit its result after confirmation.
export function preview(text, format, books) {
  const { book, loc } = parseBook(text, format)
  const old = books.find((b) => b.book_id === book.book_id)
  const combined = new Map(old?.entries.map((e) => [e.id, e]))
  let added = 0,
    updated = 0,
    unchanged = 0
  const newIds = new Set(book.entries.map((e) => e.id))
  for (const [i, e] of book.entries.entries()) {
    for (const ref of e.confusable_ids || []) {
      if (ref === e.id || (!combined.has(ref) && !newIds.has(ref)))
        fail(
          loc(i) +
            ` confusable_ids，${ref} ${ref === e.id ? '不能引用自己' : '不存在，请先导入对应词条'}。`,
        )
    }
    const prev = combined.get(e.id)
    if (prev && (prev.word !== e.word || prev.reading !== e.reading))
      fail(
        `${loc(i)} 编号冲突，${e.id} 原为 ${prev.word}（${prev.reading}），文件中为 ${e.word}（${e.reading}）。新词请使用新编号。`,
      )
    const next = { ...prev, ...e }
    if (!prev) added++
    else if (JSON.stringify(prev) === JSON.stringify(next)) unchanged++
    else updated++
    combined.set(e.id, next)
  }
  const warnings = [],
    signatures = new Map()
  for (const e of combined.values()) {
    const key = JSON.stringify([e.word, e.reading, e.meaning])
    if (signatures.has(key))
      warnings.push(`${signatures.get(key)} 和 ${e.id} 内容相同，将保留两张卡片。`)
    else signatures.set(key, e.id)
  }
  return {
    book: { ...book, entries: [...combined.values()] },
    oldTitle: old?.book_title,
    added,
    updated,
    unchanged,
    warnings,
    examples: book.entries.slice(0, 3),
  }
}

export async function readBook(file, books) {
  if (file.size > maxBytes) fail('文件超过 10 MiB，请拆分后导入。')
  const bytes = await file.arrayBuffer()
  let text
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    fail('文件编码有误，请另存为 UTF-8。')
  }
  const format = /\.(csv|json)$/i.exec(file.name)?.[1].toLowerCase()
  return preview(text, format, books)
}
