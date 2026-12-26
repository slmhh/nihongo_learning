import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import manifest from './manifest.json' with { type: 'json' }

const [level, ...extra] = process.argv.slice(2)
const files = manifest.files.filter((entry) => level === undefined || entry.level === level)
if (extra.length || !files.length) {
  console.error('用法：node resources/jlpt/verify.mjs [N1|N2|N3|N4|N5]')
  process.exit(2)
}

const root = new URL('../../.local/JLPT/', import.meta.url)
let passed = 0
for (const entry of files) {
  try {
    const target = new URL(entry.file, root)
    if (!target.href.startsWith(root.href)) throw new Error('文件路径超出资料目录')
    const data = await readFile(target)
    if (data.length !== entry.bytes) throw new Error('文件大小不符')
    if (createHash('sha256').update(data).digest('hex') !== entry.sha256) {
      throw new Error('SHA-256 不匹配')
    }
    passed++
  } catch (error) {
    console.error(entry.file, error.code === 'ENOENT' ? '缺少文件' : error.message)
  }
}

console.log(`${level ?? 'N1–N5'} 共 ${files.length} 份资料，${passed} 份校验通过。`)
if (passed !== files.length) process.exitCode = 1
