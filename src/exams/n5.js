// PDF page numbers are 1-based. Vertical bounds are thousandths of page height.
// Each consecutive pair of bounds frames a question on that page.
const pages = (...groups) =>
  groups.flatMap(([page, top, ...bottoms]) =>
    bottoms.map((bottom, i) => [page, i ? bottoms[i - 1] : top, bottom]),
  )

const layouts = {
  2012: {
    V: pages(
      [3, 339, 452, 534, 616, 697, 781, 873],
      [4, 61, 145, 227, 308, 397],
      [5, 299, 387, 501, 583, 665, 747, 868],
      [6, 61, 175, 260],
      [7, 339, 452, 567, 649, 730, 812, 898],
      [8, 61, 142, 223, 439, 709],
      [9, 438, 617, 803],
      [10, 61, 239, 419, 607],
    ),
    G: pages(
      [3, 299, 387, 469, 587, 730, 827],
      [4, 60, 207, 322, 407, 518, 633, 747, 906],
      [5, 60, 240, 420, 502, 794],
      [6, 682, 842],
      [7, 60, 240, 354, 534, 795],
      [9, 60, 179, 293, 375, 456, 550],
    ),
    passage: [
      [8, 174, 510],
      [8, 510, 775],
    ],
    R: [
      [[1, 188, 550]],
      [[2, 60, 685]],
      [[3, 60, 665]],
      [[5, 187, 775]],
      [
        [5, 187, 575],
        [6, 60, 255],
      ],
      [
        [7, 185, 478],
        [8, 60, 840],
      ],
    ],
    answers: {
      V: ['2412234223', '12344131', '4311321424', '31234'],
      G: ['2324323133114241', '41422', '42431'],
      R: ['234', '41', '2'],
      L: ['2233144', '432413', '13232', '112331'],
    },
    // Each cue is in seconds. The last cue marks the end, after the final prompt.
    cues: [
      [160, 228, 286, 339, 405, 480, 547, 628],
      [117, 192, 265, 329, 391, 457, 533],
      [89, 128, 164, 197, 232, 272],
      [77, 111, 141, 171, 201, 229, 260],
    ],
  },
  2018: {
    V: pages(
      [3, 347, 431, 514, 599, 683, 801, 892],
      [4, 60, 177, 262, 345, 431, 514, 605],
      [5, 313, 431, 515, 599, 683, 767, 860],
      [6, 60, 178, 270],
      [7, 347, 431, 515, 599, 683, 800, 948],
      [8, 60, 144, 262, 380, 470],
      [9, 448, 632, 823],
      [10, 60, 245, 431, 622],
    ),
    G: pages(
      [3, 309, 393, 477, 561, 645, 729, 858],
      [4, 58, 174, 258, 375, 527, 649, 797, 899],
      [5, 58, 174, 393, 595],
      [6, 697, 900],
      [7, 58, 174, 258, 342, 472],
      [9, 60, 144, 262, 380, 464, 580],
    ),
    passage: [
      [8, 174, 496],
      [8, 496, 770],
    ],
    R: [
      [[1, 182, 544]],
      [[2, 59, 767]],
      [[3, 59, 752]],
      [
        [5, 186, 842],
        [6, 60, 248],
      ],
      [
        [5, 186, 842],
        [6, 248, 437],
      ],
      [
        [7, 190, 450],
        [8, 58, 887],
      ],
    ],
    answers: {
      V: ['413134142322', '43211432', '4431212341', '21324'],
      G: ['2414231312432431', '42321', '21433'],
      R: ['321', '23', '4'],
      L: ['3142143', '413122', '33122', '133212'],
    },
    cues: [
      [151, 217, 277, 340, 410, 498, 561, 635],
      [113, 173, 231, 307, 385, 468, 542],
      [87, 129, 166, 200, 236, 276],
      [74, 110, 139, 171, 205, 237, 268],
    ],
  },
}

const sections = {
  V: [
    '文字词汇',
    ['选择画线词的读音', '选择画线词的正确写法', '选择最适合填入括号的词', '选择意思最接近的句子'],
  ],
  G: [
    '语法',
    ['选择最适合填入括号的选项', '排列句子，选择 ★ 位置的词', '阅读短文，选择对应空格的答案'],
  ],
  R: ['阅读', ['阅读材料，选择最佳答案', '阅读文章，选择最佳答案', '根据图表信息选择答案']],
  L: [
    '听力',
    [
      '听对话，选择接下来要做的事',
      '听录音，选择符合提问的答案',
      '看图听录音，选择合适的说法',
      '听录音，选择最合适的回应',
    ],
  ],
}

const listening = [
  ...[4, 5, 6].flatMap((p) => [
    [p, 57, 492],
    [p, 492, 933],
  ]),
  [7, 57, 510],
  ...[9, 10, 11, 13, 14].flatMap((p) => [
    [p, 57, 492],
    [p, 492, 933],
  ]),
  [15, 57, 510],
]

function paper(year) {
  const layout = layouts[year]
  const questions = []
  const groups = []
  for (const [section, [name, instructions]] of Object.entries(sections)) {
    const start = questions.length
    layout.answers[section].forEach((answers, part) => {
      Array.from(answers, Number).forEach((answer, j) => {
        const i = questions.length - start
        let crops, audio
        if (section === 'L') {
          const cue = layout.cues[part]
          // Stop inside the silent answer interval, before the next question number.
          audio = { file: 'Q' + (part + 1), start: cue[j], end: cue[j + 1] - 3 }
          crops = listening[i] ? [listening[i]] : []
        } else if (section === 'R') {
          crops = layout.R[i]
        } else {
          crops = [layout[section][i]]
          if (section === 'G' && part === 2) crops.unshift(layout.passage[j < 2 ? 0 : 1])
        }
        const number = section === 'R' ? 27 + i : section === 'L' ? j + 1 : i + 1
        const block = part + (section === 'R' ? 4 : 1)
        const label = name + (audio ? ' ' + block + ' 大题' : '') + ' · 第 ' + number + ' 题'
        questions.push({
          index: questions.length,
          label,
          section,
          number,
          block,
          instruction: instructions[part],
          answer,
          count: audio && part >= 2 ? 3 : 4,
          crops,
          audio,
        })
      })
    })
    groups.push({ section, name, start, items: questions.slice(start) })
  }
  return {
    year,
    id: 'n5-' + year,
    title: 'N5 官方试题集 · 第' + (year === 2012 ? '一' : '二') + '辑',
    groups,
    questions,
  }
}

export const papers = [paper(2012), paper(2018)]

export function grade(paper, answers) {
  const status = paper.questions.map((q) =>
    !answers[q.index] ? 'blank' : answers[q.index] === q.answer ? 'correct' : 'wrong',
  )
  const correct = status.filter((s) => s === 'correct').length
  const blank = status.filter((s) => s === 'blank').length
  return {
    status,
    correct,
    blank,
    wrong: status.length - correct - blank,
    percent: Math.round((correct / status.length) * 100),
  }
}
