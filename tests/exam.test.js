import test from 'node:test'
import assert from 'node:assert/strict'
import { papers, grade } from '../src/exams/n5.js'
import { source } from '../src/exams/files.js'

for (const paper of papers) {
  const { year, questions, groups } = paper
  test(year + ' N5 question numbers, answer options and paper pages', () => {
    assert.deepEqual(
      groups.map((g) => g.items.length),
      [year === 2012 ? 33 : 35, 26, 6, 24],
    )
    assert.equal(new Set(questions.map((q) => q.label)).size, questions.length)
    assert.deepEqual(
      groups.flatMap((g) => g.items),
      questions,
    )
    assert.equal(groups[2].items[0].number, 27)
    assert.equal(groups[2].items.at(-1).number, 32)
    for (const [index, q] of questions.entries()) {
      assert.equal(q.index, index)
      assert.ok(Number.isInteger(q.answer) && q.answer >= 1 && q.answer <= q.count)
      assert.equal(q.count, q.section === 'L' && q.block >= 3 ? 3 : 4)
      const audioOnly = q.section === 'L' && q.block === 4
      assert.equal(q.crops.length === 0, audioOnly)
      if (q.section === 'G' && q.number >= 22) assert.equal(q.crops.length, 2)
      const file = source(year, q.section)
      assert.ok(file.url.includes(String(year) + '/'))
      for (const [page, start, end] of q.crops) {
        assert.ok(page >= 1 && page <= file.pages, q.label)
        assert.ok(0 <= start && start < end && end <= 1000, q.label)
      }
    }
  })

  test(year + ' N5 listening skips examples and stays within each recording', () => {
    const listening = groups[3].items
    for (const [i, count] of [7, 6, 5, 6].entries()) {
      const block = listening.filter((q) => q.block === i + 1)
      assert.equal(block.length, count)
      const file = source(year, 'Q' + (i + 1))
      let last = 0
      for (const [j, q] of block.entries()) {
        assert.equal(q.number, j + 1)
        const { start, end } = q.audio
        assert.equal(q.audio.file, file.component)
        assert.ok(last < start && start < end && end <= file.duration_seconds, q.label)
        last = end
      }
    }
  })

  test(year + ' N5 grading counts skipped questions once and includes them in the total', () => {
    const n = year === 2012 ? 89 : 91
    const result = grade(paper, [year === 2012 ? 2 : 4, 3, null])
    assert.deepEqual(result.status.slice(0, 3), ['correct', 'wrong', 'blank'])
    assert.equal(result.correct, 1)
    assert.equal(result.wrong, 1)
    assert.equal(result.blank, n - 2)
    assert.equal(result.percent, 1)
    assert.equal(grade(paper, []).blank, n)
    assert.equal(
      grade(
        paper,
        questions.map((q) => q.answer),
      ).percent,
      100,
    )
  })
}
