import React, { useEffect, useRef, useState } from 'react'
import {
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Headphones,
  BookOpen,
  Upload,
  RotateCcw,
  X,
  CircleMinus,
} from 'lucide-react'
import { useApp, Modal, PageTitle, Progress, Pager } from '../ui'
import { papers, grade } from './n5'
import { importPapers, cachedFiles } from './files'
import Media from './Media'
import './exams.css'

const labels = { correct: '答对', wrong: '答错', blank: '未答' }
const answeredCount = (run) => run?.answers.filter(Boolean).length ?? 0

function Library({ open, onImport, local }) {
  const { p } = useApp()
  return (
    <>
      <PageTitle title="在线做题">
        <button className="secondary" onClick={onImport}>
          <Upload size={17} />
          导入试卷
        </button>
      </PageTitle>
      <div className="examBooks">
        {papers.map((paper) => {
          const run = p.exams?.[paper.id]
          const total = paper.questions.length
          const result = run?.submitted && grade(paper, run.answers)
          const count = answeredCount(run)
          return (
            <section className="panel examBook" key={paper.id}>
              <div className="line">
                <div className="examCover" aria-hidden="true">
                  <span>JLPT</span>
                  <strong>N5</strong>
                  <span>{paper.year}</span>
                </div>
                <div>
                  <small>
                    {paper.year} 年版 {local.includes(paper.year) && ' · 已缓存'}
                  </small>
                  <h2>{paper.title}</h2>
                  <div className="line muted small">
                    <BookOpen size={16} />
                    {total} 题 <Headphones size={16} />
                    含听力
                  </div>
                </div>
              </div>
              <div className="examParts">
                {paper.groups.map(({ name, items }) => (
                  <span key={name}>
                    {name}
                    <b>{items.length}</b>
                  </span>
                ))}
              </div>
              <div className="row">
                <div className="grow">
                  {result ? (
                    <strong className="green">正确率 {result.percent}%</strong>
                  ) : (
                    <small>{run ? '已答 ' + count + ' / ' + total + ' 题' : '尚未开始'}</small>
                  )}
                  <Progress value={result ? result.correct : count} total={total} />
                </div>
                <button className="primary" onClick={() => open(paper)}>
                  {result ? '查看成绩' : run ? '继续做题' : '开始做题'}
                  <ArrowRight size={18} />
                </button>
              </div>
            </section>
          )
        })}
      </div>
      <p className="muted small examNote">
        选自两辑{' '}
        <a href="https://www.jlpt.jp/e/samples/sampleindex.html" target="_blank" rel="noreferrer">
          JLPT 官方试题集
        </a>
        ，年份为出版年。 开始后按需从{' '}
        <a
          href="https://github.com/takosenpai2687/jp-notes/tree/88b3e350b7d4ed41648f1db731c97dddb6f1b377/raw/jlpt/N5"
          target="_blank"
          rel="noreferrer"
        >
          GitHub 资料存档
        </a>{' '}
        加载题本和录音，也可导入本地 ZIP。 答题进度保存在此浏览器。每题 1 分，未答计 0
        分，练习分数不等同于 JLPT 官方成绩。
      </p>
    </>
  )
}

function ImportDialog({ close, saved }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function select(file) {
    if (!file || busy) return
    setBusy(true)
    setError('')
    try {
      saved(await importPapers(file))
    } catch (e) {
      setError(e.name === 'QuotaExceededError' ? '浏览器空间不足，未导入试卷。' : e.message)
      setBusy(false)
    }
  }
  return (
    <Modal
      title="导入 N5 试卷"
      close={() => {
        if (!busy) close()
      }}
    >
      <p>
        选择 N5 资料包或 N1–N5 合集 ZIP，无需解压。只读取 N5
        的题本和听力，文件保存在本机，已有答案不会被覆盖。
      </p>
      <label className="drop">
        <input
          aria-label="选择试卷压缩包"
          type="file"
          accept=".zip,application/zip"
          disabled={busy}
          onChange={(e) => {
            select(e.target.files[0])
            e.target.value = ''
          }}
        />
        <Upload size={26} />
        <strong>{busy ? '正在校验试卷…' : '选择 ZIP 文件'}</strong>
        <small>支持 2012 年版与 2018 年版</small>
      </label>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
    </Modal>
  )
}

function SheetIndex({ paper, run, current, result, jump }) {
  const active = useRef(null)
  useEffect(() => {
    const container = active.current?.closest('.examSide,dialog')
    if (!container || !container.clientHeight) return
    const button = active.current.getBoundingClientRect()
    const bounds = container.getBoundingClientRect()
    if (button.top < bounds.top || button.bottom > bounds.bottom)
      container.scrollTop += button.top - bounds.top - bounds.height / 2
  }, [current])
  return (
    <div className="examIndex">
      {paper.groups.map((group) => (
        <section key={group.section}>
          <div className="row">
            <b>{group.name}</b>
            <small>
              {
                group.items.filter((q) =>
                  result ? result.status[q.index] === 'correct' : run.answers[q.index],
                ).length
              }
              {' / '}
              {group.items.length} {result ? '答对' : '已答'}
            </small>
          </div>
          <div className="examNumbers">
            {group.items.map((q) => (
              <button
                key={q.index}
                ref={current === q.index ? active : null}
                aria-current={current === q.index ? 'step' : undefined}
                className={result ? result.status[q.index] : run.answers[q.index] ? 'filled' : ''}
                aria-label={
                  q.label +
                  '，' +
                  (result ? labels[result.status[q.index]] : run.answers[q.index] ? '已答' : '未答')
                }
                onClick={() => jump(q.index)}
              >
                {q.audio ? q.block + '-' + q.number : q.number}
              </button>
            ))}
          </div>
        </section>
      ))}
    </div>
  )
}

function Results({ paper, run, result, review, redo, back }) {
  const [filter, setFilter] = useState(result.wrong ? 'wrong' : result.blank ? 'blank' : 'all')
  const [page, setPage] = useState(1)
  const report = useRef(null)
  const perPage = 10
  const visible = paper.questions.filter((q) => {
    const status = result.status[q.index]
    return filter === 'all' || (filter === 'missed' ? status !== 'correct' : status === filter)
  })
  return (
    <>
      <PageTitle title="答题结果" back={back}>
        <button className="secondary" onClick={redo}>
          <RotateCcw size={17} />
          重做试卷
        </button>
      </PageTitle>
      <section className="panel examScore">
        <div>
          <h2>{paper.title}</h2>
          <div className="examPercent">
            <strong>{result.percent}%</strong> 正确率
          </div>
          <div className="examTotals">
            <span>答对 {result.correct}</span>
            <span>答错 {result.wrong}</span>
            <span>未答 {result.blank}</span>
          </div>
          <small>
            练习得分 {result.correct} / {paper.questions.length} 分 · 每题 1 分
          </small>
        </div>
        <div>
          {paper.groups.map(({ name, items }) => {
            const correct = items.filter((q) => result.status[q.index] === 'correct').length
            return (
              <div className="examBreakdown" key={name}>
                <span>{name}</span>
                <Progress value={correct} total={items.length} />
                <span>
                  {correct} / {items.length}
                </span>
              </div>
            )
          })}
        </div>
      </section>
      <section ref={report} className="panel sectionPad examReport">
        <div className="row">
          <h2>答案核对</h2>
          <select
            aria-label="筛选答题结果"
            value={filter}
            onChange={(e) => {
              setFilter(e.target.value)
              setPage(1)
            }}
          >
            <option value="missed">错题和未答</option>
            <option value="wrong">只看错题</option>
            <option value="blank">只看未答</option>
            <option value="all">全部题目</option>
          </select>
        </div>
        {visible.length === 0 ? (
          <p className="muted">当前筛选下没有题目。</p>
        ) : (
          <>
            <div className="examReportRow muted small">
              <span>原卷题号</span>
              <span>你的答案</span>
              <span>正确答案</span>
            </div>
            {visible.slice((page - 1) * perPage, page * perPage).map(({ index, label }) => {
              const status = result.status[index]
              const Icon = status === 'correct' ? Check : status === 'wrong' ? X : CircleMinus
              return (
                <button
                  className={'examReportRow ' + status}
                  key={index}
                  onClick={() => review(index)}
                >
                  <span>
                    <Icon size={16} />
                    {label}
                  </span>
                  <b>{run.answers[index] || '未答'}</b>
                  <b className="green">{paper.questions[index].answer}</b>
                  <ChevronRight size={17} />
                </button>
              )
            })}
            {visible.length > perPage && (
              <Pager
                label="答案列表分页"
                page={page}
                pages={Math.ceil(visible.length / perPage)}
                onChange={(next) => {
                  setPage(next)
                  report.current.scrollIntoView({ block: 'start' })
                }}
              />
            )}
          </>
        )}
      </section>
    </>
  )
}

function Workbench({
  paper,
  run,
  result,
  current,
  jump,
  choose,
  finish,
  back,
  onImport,
  revision,
}) {
  const [sheet, showSheet] = useState(false)
  const q = paper.questions[current]
  const chosen = run.answers[current]
  const count = answeredCount(run)
  const total = paper.questions.length
  const index = (
    <SheetIndex
      paper={paper}
      run={run}
      current={current}
      result={result}
      jump={(i) => {
        showSheet(false)
        jump(i)
      }}
    />
  )
  return (
    <>
      <div className="row examHeading">
        <button className="link" onClick={back}>
          <ChevronLeft size={18} />
          {result ? '返回成绩' : '试卷列表'}
        </button>
        <strong>{paper.title}</strong>
        <button className="secondary examSheetButton" onClick={() => showSheet(true)}>
          <ClipboardList size={17} />
          答题卡
        </button>
        {!result && (
          <button className="primary" onClick={finish}>
            交卷
          </button>
        )}
      </div>
      <div className="examLayout">
        <section className="panel examPaper">
          <div className="row">
            <strong>{result ? '试题回看' : '已答 ' + count + ' / ' + total + ' 题'}</strong>
            <small>
              {paper.year} 年版 · 第 {q.index + 1} 题 / {total}
            </small>
          </div>
          <Progress value={result ? current + 1 : count} total={total} />
          <div className="examSections">
            {paper.groups.map((group) => (
              <button
                key={group.section}
                aria-pressed={q.section === group.section}
                onClick={() => jump(group.start)}
              >
                {group.name}
              </button>
            ))}
          </div>
          <article>
            <div className="examNumber">
              第 {q.block} 大题 · 第 {q.number} 题
            </div>
            <h2>{q.instruction}</h2>
            <Media key={revision} year={paper.year} question={q} onImport={onImport} />
            <div className="examChoices" role="group" aria-label="选择答案">
              {Array.from({ length: q.count }, (_, i) => i + 1).map((n) => (
                <button
                  key={n}
                  aria-label={'选项 ' + n}
                  aria-pressed={chosen === n}
                  disabled={!!result}
                  className={
                    result && n === q.answer ? 'correct' : result && chosen === n ? 'wrong' : ''
                  }
                  onClick={() => choose(n)}
                >
                  {n}
                  {result && n === q.answer ? (
                    <Check size={17} />
                  ) : (
                    chosen === n && (result ? <X size={17} /> : <Check size={17} />)
                  )}
                </button>
              ))}
            </div>
            {result && (
              <div className={'examVerdict ' + result.status[current]}>
                <b>{labels[result.status[current]]}</b>你的答案 {chosen || '未答'}　正确答案{' '}
                {q.answer}
              </div>
            )}
          </article>
          <div className="row examFoot">
            <button className="secondary" disabled={!current} onClick={() => jump(current - 1)}>
              <ChevronLeft size={17} />
              上一题
            </button>
            {!result && chosen && (
              <button className="link" onClick={() => choose(null)}>
                清除选择
              </button>
            )}
            {current < total - 1 ? (
              <button className="primary" onClick={() => jump(current + 1)}>
                下一题
                <ChevronRight size={17} />
              </button>
            ) : (
              <button className="primary" onClick={result ? back : finish}>
                {result ? '返回成绩' : '检查并交卷'}
              </button>
            )}
          </div>
        </section>
        <aside className="panel examSide">
          <h2>
            <ClipboardList size={20} />
            答题卡
          </h2>
          {index}
        </aside>
      </div>
      {sheet && (
        <Modal title="答题卡" close={() => showSheet(false)}>
          {index}
        </Modal>
      )}
    </>
  )
}

export default function Exams() {
  const { p, change, notify } = useApp()
  const [modal, setModal] = useState('')
  const [review, setReview] = useState(null)
  const [local, setLocal] = useState([])
  const [revision, refresh] = useState(0)
  const resultScroll = useRef(0)
  const paper = papers.find((x) => x.id === p.activeExam)
  const run = p.exams?.[paper?.id]
  const result = run?.submitted ? grade(paper, run.answers) : null
  useEffect(() => {
    cachedFiles()
      .then(setLocal)
      .catch(() => {})
  }, [revision, paper])

  function open(target, reset = false) {
    change((d) => {
      d.exams ??= {}
      d.activeExam = target?.id ?? null
      if (target && (reset || !d.exams[target.id])) {
        d.exams[target.id] = { cursor: 0, answers: Array(target.questions.length).fill(null) }
      }
    })
    setReview(null)
    setModal('')
    window.scrollTo(0, 0)
  }
  function jump(i) {
    if (result) setReview(i)
    else
      change((d) => {
        d.exams[paper.id].cursor = i
      })
    setModal('')
    window.scrollTo(0, 0)
  }
  function submit() {
    change((d) => {
      d.exams[paper.id].submitted = Date.now()
    })
    setModal('')
    window.scrollTo(0, 0)
  }
  const onImport = () => setModal('import')
  const blank = run?.answers.indexOf(null)
  return (
    <div className="exams">
      {!run ? (
        <Library open={open} onImport={onImport} local={local} />
      ) : (
        <>
          {result && (
            <div hidden={review !== null}>
              <Results
                paper={paper}
                run={run}
                result={result}
                back={() => open(null)}
                review={(i) => {
                  resultScroll.current = window.scrollY
                  jump(i)
                }}
                redo={() => setModal('redo')}
              />
            </div>
          )}
          {(!result || review !== null) && (
            <Workbench
              paper={paper}
              run={run}
              result={result}
              current={review ?? run.cursor}
              jump={jump}
              finish={() => setModal('submit')}
              onImport={onImport}
              revision={revision}
              choose={(n) =>
                change((d) => {
                  d.exams[paper.id].answers[run.cursor] = n
                })
              }
              back={() => {
                if (!result) return open(null)
                setReview(null)
                requestAnimationFrame(() => window.scrollTo(0, resultScroll.current))
              }}
            />
          )}
        </>
      )}
      {modal === 'import' && (
        <ImportDialog
          close={() => setModal('')}
          saved={(years) => {
            setModal('')
            refresh((r) => r + 1)
            notify('已导入 N5 ' + years.join('、') + ' 年版')
          }}
        />
      )}
      {modal === 'submit' && run && (
        <Modal title="确认交卷" close={() => setModal('')}>
          <p>
            共 {run.answers.length} 题，已答 {answeredCount(run)} 题，未答{' '}
            {run.answers.length - answeredCount(run)} 题。未答题计 0 分，交卷后本次答案不可修改。
          </p>
          {blank !== -1 && (
            <button className="link" onClick={() => jump(blank)}>
              跳至第一道未答题
              <ArrowRight size={15} />
            </button>
          )}
          <div className="two full">
            <button className="secondary" onClick={() => setModal('')}>
              继续答题
            </button>
            <button className="primary" onClick={submit}>
              确认交卷
            </button>
          </div>
        </Modal>
      )}
      {modal === 'redo' && (
        <Modal title="重做试卷" close={() => setModal('')}>
          <p>重新开始会替换这套试卷当前的答案和成绩，其他试卷不受影响。</p>
          <div className="two">
            <button className="secondary" onClick={() => setModal('')}>
              取消
            </button>
            <button className="primary" onClick={() => open(paper, true)}>
              确认重做
            </button>
          </div>
        </Modal>
      )}
    </div>
  )
}
