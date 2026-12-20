import { test, expect } from '@playwright/test'
const button = (p, name) => p.getByRole('button', { name, exact: true })
const click = (p, name) => button(p, name).click()
async function fits(p) {
  await expect(p.getByRole('main')).toBeVisible()
  expect(await p.getByRole('main').evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true)
}
async function upload(p, file) {
  await click(p, '导入词书')
  await p.getByLabel('选择词书文件').setInputFiles(file)
}
test('CSV, repeated kana, reload after a tap, next-day review, JSON and rejection', async ({
  page: p,
}) => {
  const errors = []
  p.on('pageerror', (error) => errors.push(error.message))
  await p.clock.setFixedTime(new Date('2026-12-28T10:30:00+08:00'))
  await p.goto('/')
  await fits(p)
  await upload(p, 'wordbooks/template-v1.csv')
  await click(p, '确认导入')
  await expect(p.getByText('已学 0 / 2 词')).toBeVisible()
  await fits(p)
  await click(p, '开始背词')
  await click(p, '下一步')
  await click(p, '下一步')
  const read = async () => p.locator('.exercise .meaning').innerText()
  for (let i = 0; i < 2; i++) {
    const ans = (await read()) === '伞' ? 'かさ' : 'コーヒー'
    await click(p, ans[0])
    await p.reload()
    await expect(button(p, '已拼写 ' + ans[0])).toBeVisible()
    for (const char of ans.slice(1)) await click(p, char)
    await click(p, '提交答案')
    await expect(p.getByText('答对了！')).toBeVisible()
    await click(p, i ? '查看小结' : '下一步')
  }
  await expect(p.getByText('复习日 12月29日')).toHaveCount(2)
  await click(p, '今天先学到这里')
  await p.clock.setFixedTime(new Date('2026-12-29T07:00:00+08:00'))
  await p.reload()
  await click(p, '开始复习')
  await click(p, '看提示')
  for (let i = 0; i < 2; i++) {
    for (const char of (await read()) === '伞' ? 'かさ' : 'コーヒー') await click(p, char)
    await click(p, '提交答案')
  }
  await expect(p.getByText('这一轮的答案')).toBeVisible()
  await expect(p.getByText('复习日 12月30日')).toBeVisible()
  await expect(p.getByText('复习日 1月1日')).toBeVisible()
  await click(p, '下一步')
  for (const char of (await read()) === '伞' ? 'かさ' : 'コーヒー') await click(p, char)
  await click(p, '提交答案')
  await click(p, '查看小结')
  await click(p, '今天先学到这里')
  await upload(p, 'wordbooks/starter-v1.json')
  await expect(p.getByRole('dialog').getByText('12', { exact: true })).toBeVisible()
  await click(p, '取消')
  await upload(p, {
    name: 'bad.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from('version,book_id,book_title,id,word,reading,meaning\n1,xx,书,w,傘,kasa,伞'),
  })
  await expect(p.getByRole('alert')).toContainText('reading')
  await click(p, '关闭')
  expect(errors).toEqual([])
})
test('introductory lesson, silent mode, kana switching, and local audio', async ({ page: p }) => {
  await p.goto('/')
  await click(p, '开始第一课')
  await fits(p)
  await click(p, '下一步')
  const audio = p.waitForResponse((r) => r.url().endsWith('.mp3'))
  await click(p, '播放题目')
  expect((await audio).ok()).toBe(true)
  await click(p, '静音')
  for (let n = 0; n < 3; n++) {
    const roman = await p.locator('.largeKana').innerText()
    await click(p, { a: 'あ', ka: 'か', sa: 'さ' }[roman])
    await expect(p.getByText('答对了！')).toBeVisible()
    await click(p, '下一步')
  }
  await click(p, '下一步')
  await click(p, '下一步')
  for (let i = 0; i < 2; i++) {
    const text = await p.locator('.exercise .meaning').innerText()
    for (const c of text === '伞' ? 'かさ' : 'あさ') await click(p, c)
    await click(p, '提交答案')
    await click(p, '下一步')
  }
  await click(p, 'かさ')
  await click(p, '查看小结')
  await expect(p.getByText('这一轮完成啦！')).toBeVisible()
  await click(p, '今天先学到这里')
  await p.getByRole('navigation').getByText('五十音').click()
  await expect(p.locator('.kanaRows button')).toHaveCount(46)
  await click(p, '片假名')
  await p.locator('.kanaRows button').first().click()
  await fits(p)
  await click(p, '拗音')
  await expect(p.locator('.kanaRows button')).toHaveCount(33)
  await click(p, '假名练习')
  await click(p, '看假名选读音')
  await fits(p)
})
test('mobile and desktop layouts fit the viewport', async ({ page: p }) => {
  await p.goto('/')
  for (const width of [360, 390, 768, 900, 1280]) {
    await p.setViewportSize({ width, height: 820 })
    for (const label of ['今日学习', '五十音', '背单词', '复习', '我的词书']) {
      await p
        .getByRole('navigation')
        .getByRole('button', { name: label, exact: true })
        .click({ timeout: 3000 })
      await fits(p)
    }
  }
})
