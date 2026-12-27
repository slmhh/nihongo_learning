import { test, expect } from '@playwright/test'
import { existsSync } from 'node:fs'
import { source } from '../src/exams/files.js'

const button = (page, name) => page.getByRole('button', { name, exact: true })
const zip = ['.local/JLPT-N5.zip', '.local/JLPT-N1-N2-N3-N4-N5.zip'].find((path) =>
  existsSync(path),
)

test('N5 mobile answers, recovery, submission, review and retake with external media offline', async ({
  page,
}) => {
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.route('https://raw.githubusercontent.com/**', (r) => r.abort())
  const click = (name) => button(page, name).click()
  await page.goto('/')
  await click('在线做题')
  await button(page, '开始做题').first().click()
  await expect(page.getByRole('alert')).toContainText('资料加载失败')
  await click('导入试卷')
  await page
    .getByLabel('选择试卷压缩包')
    .setInputFiles({
      name: 'broken.zip',
      mimeType: 'application/zip',
      buffer: Buffer.from('not a zip'),
    })
  await expect(page.getByRole('dialog').getByRole('alert')).toBeVisible()
  await click('关闭')
  await click('选项 2')
  await click('清除选择')
  await click('选项 1')
  await click('下一题')
  await click('选项 4')
  await page.reload()
  await expect(page.getByText('已答 2 / 89 题')).toBeVisible()
  await expect(button(page, '选项 4')).toHaveAttribute('aria-pressed', 'true')
  await click('答题卡')
  await button(page.getByRole('dialog'), '听力 4 大题 · 第 1 题，未答').click()
  await expect(page.getByRole('group', { name: '选择答案' }).getByRole('button')).toHaveCount(3)
  await click('交卷')
  await click('跳至第一道未答题')
  await expect(page.getByText('第 1 大题 · 第 3 题')).toBeVisible()
  await click('交卷')
  await expect(page.getByRole('dialog')).toContainText('未答 87 题')
  await click('确认交卷')
  await expect(page.getByText('答对 1', { exact: true })).toBeVisible()
  await expect(page.getByText('答错 1', { exact: true })).toBeVisible()
  await expect(page.getByText('未答 87', { exact: true })).toBeVisible()
  await page.reload()
  await page.getByLabel('筛选答题结果').selectOption('wrong')
  const row = page.locator('button.examReportRow')
  await expect(row).toHaveCount(1)
  await expect(row.locator('b')).toHaveText(['1', '2'])
  await row.click()
  await expect(button(page, '选项 1')).toBeDisabled()
  await expect(page.locator('.examVerdict')).toContainText('正确答案 2')
  await click('返回成绩')
  await expect(row).toHaveCount(1)
  await page.getByLabel('筛选答题结果').selectOption('all')
  await expect(row).toHaveCount(10)
  await click('下一页')
  await expect(row.first()).toContainText('第 11 题')
  await row.first().click()
  await click('返回成绩')
  await expect(row.first()).toContainText('第 11 题')
  await click('返回')
  await click('开始做题')
  await click('选项 3')
  await click('试卷列表')
  await click('查看成绩')
  await click('重做试卷')
  await click('确认重做')
  await expect(page.getByText('已答 0 / 89 题')).toBeVisible()
  await click('试卷列表')
  await expect(page.getByText('已答 1 / 91 题')).toBeVisible()
  expect(errors).toEqual([])
})

test('N5 import, original PDF, zoom, cross-page reading and per-question playback', async ({
  page,
}) => {
  test.skip(!zip, 'Local N5 study archive is not distributed in the repository')
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  const click = (name) => button(page, name).click()
  await page.route('https://raw.githubusercontent.com/**', (r) => r.abort())
  await page.goto('/#exam')
  await click('导入试卷')
  await page.getByLabel('选择试卷压缩包').setInputFiles(zip)
  await expect(page.getByRole('dialog')).toBeHidden({ timeout: 20000 })
  await page.reload()
  await expect(page.getByText(/已缓存/)).toHaveCount(2)
  await button(page, '开始做题').last().click()
  await expect(page.locator('canvas')).toBeVisible()
  await click('放大题目')
  await expect(page.locator('.examZoom')).toBeVisible()
  await expect(
    page.getByRole('main').evaluate((e) => e.scrollWidth <= e.clientWidth),
  ).resolves.toBe(true)
  await page.setViewportSize({ width: 1200, height: 850 })
  await click('阅读 · 第 31 题，未答')
  await expect(page.locator('canvas:visible')).toHaveCount(2)
  await click('听力')
  await expect(page.locator('canvas')).toBeVisible()
  await click('播放听力')
  const audio = page.locator('audio')
  await expect.poll(() => audio.evaluate((a) => a.currentTime)).toBeGreaterThan(151.2)
  await click('暂停听力')
  await page.getByLabel('听力进度').press('End')
  await click('重听')
  await expect(button(page, '暂停听力')).toBeVisible()
  expect(await audio.evaluate((a) => a.currentTime)).toBeLessThan(154)
  await click('下一题')
  await expect(button(page, '播放听力')).toBeEnabled()
  await expect.poll(() => audio.evaluate((a) => a.currentTime)).toBeCloseTo(217, 0)
  await click('听力 4 大题 · 第 1 题，未答')
  await expect(page.locator('canvas')).toHaveCount(0)
  await expect(button(page, '播放听力')).toBeEnabled()
  await click('选项 2')
  await click('交卷')
  await click('确认交卷')
  await page.locator('button.examReportRow.wrong').click()
  await expect(page.locator('.examVerdict')).toContainText('正确答案 1')
  await click('播放听力')
  await expect(button(page, '暂停听力')).toBeVisible()
  await click('返回成绩')
  await expect(audio).toHaveCount(0)
  expect(errors).toEqual([])
})

test('N5 on-demand file rejects damaged downloads and uses the verified cached copy', async ({
  page,
}) => {
  const file = source(2012, 'V')
  const path = '.local/JLPT/' + file.file
  test.skip(!existsSync(path), 'Local paper required')
  let loads = 0
  await page.route('https://raw.githubusercontent.com/**', (r) => {
    loads++
    const resource = loads === 1 ? { body: Buffer.alloc(file.bytes) } : { path }
    return r.fulfill({ ...resource, headers: { 'Access-Control-Allow-Origin': '*' } })
  })
  await page.goto('/#exam')
  await button(page, '开始做题').first().click()
  await button(page, '重试').click()
  await expect(page.locator('canvas')).toBeVisible()
  await page.reload()
  await expect(page.locator('canvas')).toBeVisible()
  expect(loads).toBe(2)
})
