import { test, expect } from '@playwright/test'
import { starter } from '../src/learning.js'
import { romanize } from '../src/kanji/romaji.js'

const button = (p, name) => p.getByRole('button', { name, exact: true })
const answer = (p) => p.getByRole('textbox', { name: '罗马音' })
const start = (p) => p.getByRole('button', { name: /开始挑战/ }).click()
const correct = (word) => romanize(starter.entries.find((e) => e.word === word).reading).text

test('play by keyboard, resume a partial answer, then redo just the missed word', async ({
  page: p,
}) => {
  await p.goto('/#vocab')
  await button(p, '汉字挑战').click()
  await start(p)
  const input = answer(p),
    prompt = p.locator('.kgPrompt h1')
  const first = await prompt.innerText()
  await expect(input).toBeFocused()
  await input.fill('中文')
  await input.press('Enter')
  await expect(p.getByRole('alert')).toHaveText('请用英文字母输入罗马音')
  await input.fill('abc')
  await button(p, '暂停').click()
  await expect(button(p, '继续挑战')).toBeVisible()
  await p.reload()
  await button(p, '继续挑战').click()
  await expect(prompt).toHaveText(first)
  await expect(input).toHaveValue('abc')
  await input.fill('xyz')
  await p.goBack()
  await button(p, '汉字挑战').click()
  await button(p, '继续挑战').click()
  await expect(input).toHaveValue('xyz')
  const words = []
  for (let n = 0; n < 10; n++) {
    await expect(input).toBeFocused()
    const word = await prompt.innerText()
    expect(word).toMatch(/^[\p{Script=Han}々]+$/u)
    expect(words).not.toContain(word)
    words.push(word)
    await expect(p.locator('.kgFeedback')).toHaveCount(0)
    const card = starter.entries.find((c) => c.word === word)
    await expect(p.locator('.kgBoard')).not.toContainText(card.reading)
    // Some prompts like 椅子 are also their own translation.
    await expect(p.locator('.kgBoard').getByText(card.meaning, { exact: true })).toHaveCount(
      word === card.meaning ? 1 : 0,
    )
    await input.fill(n === 2 ? 'miss' : correct(word))
    await input.press('Enter')
    await expect(p.locator('.kgVerdict')).toContainText(n === 2 ? '读音不对' : '答对了')
    await expect(p.locator('.kgSolution code')).toHaveText(correct(word))
    await expect(p.locator('.kgFeedback')).toContainText(card.meaning)
    await p.keyboard.press('Enter')
  }
  await expect(p.locator('.kgFinish')).toContainText('答对 9 / 10')
  await expect(p.locator('.kgFinish')).toContainText('1120 分')
  await expect(p.locator('.kgRecapRow')).toHaveCount(10)
  await button(p, '再练错词').click()
  await expect(prompt).toHaveText(words[2])
  await input.fill(correct(words[2]))
  await button(p, '提交答案').click()
  await button(p, '查看成绩').click()
  await expect(p.locator('.kgFinish')).toContainText('全对通关')
  await button(p, '返回挑战').click()
  await expect(button(p, '错词 0')).toBeVisible()
  await expect(button(p, '已学 0')).toBeVisible()
})

test('timed mode shows the answer on expiry and records skipped words from a compact screen', async ({
  page: p,
}) => {
  await p.clock.install()
  await p.goto('/#review')
  await button(p, '汉字挑战').click()
  await p.getByRole('checkbox', { name: /限时挑战/ }).check()
  await start(p)
  await expect(p.getByRole('timer')).toBeVisible()
  await p.setViewportSize({ width: 360, height: 350 })
  await expect(p.locator('.kgCompact h1')).toBeInViewport({ ratio: 1 })
  await expect(button(p, '提交答案')).toBeInViewport({ ratio: 1 })
  await p.clock.fastForward(16000)
  await expect(p.locator('.kgVerdict')).toContainText('时间到')
  await button(p, '下一题').click()
  await button(p, '不会').click()
  await expect(p.locator('.kgVerdict')).toContainText('已跳过')
  await p.goBack()
  await button(p, '汉字挑战').click()
  await expect(button(p, '继续挑战')).toBeVisible()
  await expect(button(p, '错词 2')).toBeVisible()
})

test('direct entry, empty learned pool and lazy JLPT book selection', async ({ page: p }) => {
  await p.goto('/#kanji')
  await button(p, '已学 0').click()
  await expect(p.getByRole('button', { name: /开始挑战/ })).toBeDisabled()
  await p.getByLabel('出题词书').selectOption('jlpt-n5')
  await expect(button(p, '全书 391')).toHaveAttribute('aria-pressed', 'true')
  await p.getByRole('checkbox', { name: /加入带假名/ }).check()
  await expect(button(p, '全书 631')).toBeVisible()
  await start(p)
  await expect(p.locator('.kgRoundTop')).toContainText('JLPT N5')
  await expect(answer(p)).toBeVisible()
})
