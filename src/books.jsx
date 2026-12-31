import React, { useEffect, useRef, useState } from 'react'
import {
  ArrowRight,
  ChevronRight,
  FileDown,
  Upload,
  FileText,
  Search,
  AlertCircle,
  Repeat2,
  Gamepad2,
} from 'lucide-react'
import { Modal, Empty, PageTitle, Lookup, useApp, BookSummary, Pager, LevelCredit } from './ui'
import { readBook } from './wordbook'
import { loadLevel } from './library'
import { firstBook } from './learning'
import csvUrl from '../wordbooks/template-v1.csv?url'
import jsonUrl from '../wordbooks/starter-v1.json?url'
import specUrl from '../词书导入格式规范.md?url'

function ImportButton() {
  const { setModal } = useApp()
  return (
    <button className="primary" onClick={() => setModal('import')}>
      <Upload size={18} />
      导入词书
    </button>
  )
}
export function ImportDialog({ save }) {
  const { books, setModal } = useApp()
  const [preview, setPreview] = useState(),
    [error, setError] = useState(''),
    [busy, wait] = useState(false)
  const [drag, setDrag] = useState(false)
  const close = () => {
    if (!busy) setModal('')
  }
  async function pick(file) {
    if (!file || busy) return
    setError('')
    wait(true)
    try {
      setPreview(await readBook(file, books))
    } catch (e) {
      setError(e.message)
    } finally {
      wait(false)
    }
  }
  async function finish() {
    wait(true)
    try {
      await save(preview.book)
    } catch (e) {
      wait(false)
      setError('未能保存，原有词书未变。' + e.message)
    }
  }
  return (
    <Modal title={preview ? '确认导入' : '导入词书'} close={close}>
      {preview ? (
        <>
          <h3>{preview.book.book_title}</h3>
          <small>{preview.book.book_id}</small>
          {preview.oldTitle && preview.oldTitle !== preview.book.book_title && (
            <p>原书名「{preview.oldTitle}」将更新</p>
          )}
          <div className="metricRow">
            {[
              ['新增', preview.added],
              ['更新', preview.updated],
              ['未变化', preview.unchanged],
            ].map(([k, v]) => (
              <span key={k}>
                {k}
                <b>{v}</b>
              </span>
            ))}
          </div>
          {preview.examples.map((c) => (
            <div className="sample" key={c.id}>
              <b>{c.word}</b>
              <span lang="ja">{c.reading}</span>
              <span>{c.meaning}</span>
            </div>
          ))}
          {preview.warnings.length > 0 && (
            <div className="warning">
              发现 {preview.warnings.length} 组疑似重复词条。
              {preview.warnings.slice(0, 4).map((w) => (
                <div key={w}>{w}</div>
              ))}
            </div>
          )}
          <p className="muted">
            确认后，这本词书共有 {preview.book.entries.length}{' '}
            个单词。已有进度和未提交的词条会保留。
          </p>
        </>
      ) : (
        <>
          <p className="muted">选择一本 UTF-8 编码的 v1 词书。文件只在当前浏览器内处理。</p>
          <label
            className={'drop ' + (drag ? 'drag' : '')}
            onDragOver={(e) => {
              e.preventDefault()
              setDrag(true)
            }}
            onDragLeave={() => setDrag(false)}
            onDrop={(e) => {
              e.preventDefault()
              setDrag(false)
              pick(e.dataTransfer.files[0])
            }}
          >
            <input
              aria-label="选择词书文件"
              type="file"
              accept=".csv,.json"
              disabled={busy}
              onChange={(e) => {
                pick(e.target.files[0])
                e.target.value = ''
              }}
            />
            <Upload size={32} />
            <h3>{busy ? '正在检查文件…' : '选择文件或拖到这里'}</h3>
            <small>CSV / JSON　最多 10 MiB，20,000 词</small>
          </label>
          <div className="templateLinks">
            <a href={csvUrl} download="template-v1.csv">
              <FileDown size={16} />
              CSV 模板
            </a>
            <a href={jsonUrl} download="starter-v1.json">
              <FileDown size={16} />
              JSON 示例
            </a>
            <a href={specUrl} download="词书导入格式规范.md">
              <FileText size={16} />
              格式规范
            </a>
          </div>
        </>
      )}
      {error && (
        <p role="alert" className="error">
          <AlertCircle size={18} /> {error}
        </p>
      )}
      {preview && (
        <div className="two">
          <button disabled={busy} className="secondary" onClick={close}>
            取消
          </button>
          <button className="primary" disabled={busy} onClick={finish}>
            {busy ? '保存中…' : '确认导入'}
          </button>
        </div>
      )}
    </Modal>
  )
}

export function useChooseBook(destination) {
  const { change, go, saveBook } = useApp()
  const [loading, setLoading] = useState('')
  const [error, setError] = useState('')
  const request = useRef(null)
  useEffect(() => () => request.current?.abort(), [])
  async function choose(book) {
    request.current?.abort()
    setError('')
    if (!book.entries) {
      const controller = new AbortController()
      request.current = controller
      setLoading(book.book_id)
      try {
        const loaded = await loadLevel(book, controller.signal)
        if (!controller.signal.aborted) await saveBook(loaded, { builtin: true, destination })
      } catch (err) {
        if (!controller.signal.aborted)
          setError(err instanceof TypeError ? '暂时无法加载词书，请联网后重新点击。' : err.message)
      } finally {
        if (!controller.signal.aborted) setLoading('')
      }
      return
    }
    setLoading('')
    change((d) => {
      d.book = book.book_id
    })
    go(destination)
  }
  return { loading, error, choose }
}

export function Books() {
  const { p, shelf } = useApp()
  const { loading, error, choose } = useChooseBook('vocab')
  return (
    <>
      <PageTitle title="我的词书">
        <ImportButton />
      </PageTitle>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <div className="bookGrid">
        {shelf.map((b) => (
          <button
            key={b.book_id}
            className="panel bookTile"
            onClick={() => choose(b)}
            aria-current={b.book_id === p.book ? 'true' : undefined}
            aria-busy={loading === b.book_id}
            disabled={loading === b.book_id}
          >
            <div className="row">
              <span className={b.book_id === p.book ? 'chip coral' : 'chip'}>
                {b.book_id === p.book
                  ? '当前词书'
                  : b.level || b.book_id === firstBook
                    ? '内置词书'
                    : '已导入'}
              </span>
              <span className="line">
                {loading === b.book_id ? (
                  <small role="status">正在打开…</small>
                ) : (
                  b.lessons && <small>{b.lessons} 课</small>
                )}
                <ChevronRight size={18} />
              </span>
            </div>
            <BookSummary book={b} />
          </button>
        ))}
        <ImportTile />
      </div>
      <p className="footerNote">
        点击词书即可学习，进度保存在当前浏览器。
        <br />
        N4 至 N1 词书
        <LevelCredit />
        ，分级供备考参考。
      </p>
    </>
  )
}
function ImportTile() {
  const { setModal } = useApp()
  return (
    <button className="panel bookTile addBook" onClick={() => setModal('import')}>
      <Upload size={27} />
      添加词书<small>支持 CSV 与 JSON</small>
    </button>
  )
}

export function Vocabulary() {
  const { book } = useApp()
  return <WordList key={book.book_id} />
}
function WordList() {
  const { book, lists, p, learn, go } = useApp()
  const [selected, select] = useState()
  const [query, search] = useState('')
  const [filter, filterBy] = useState('all')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(5)
  const listTop = useRef(null)
  const [lesson, setLesson] = useState('')
  const list = lists.get(book.book_id)
  const group = list.filter((c) => !lesson || String(c.lesson ?? 0) === lesson)
  const paused = p.runs.find((s) => s.id === 'learn-' + book.book_id)
  const toLearn = group.filter((c) => !p.records[c.key])
  const text = query.trim().toLowerCase()
  const results = group.filter(
    (c) =>
      (filter === 'all' || (filter === 'learned') === !!p.records[c.key]) &&
      (!text ||
        [c.meaning, c.word, c.reading, ...(c.tags || [])].some((s) =>
          s.toLowerCase().includes(text),
        )),
  )
  const options = [...new Set(list.map((c) => c.lesson ?? 0))]
  const pages = Math.ceil(results.length / pageSize)
  const current = Math.min(page, pages || 1)
  const start = (current - 1) * pageSize
  const visible = results.slice(start, start + pageSize)
  function turnPage(next) {
    if (next === current) return
    setPage(next)
    if (listTop.current.getBoundingClientRect().bottom < 0) {
      listTop.current.scrollIntoView({ block: 'start' })
    }
  }
  return (
    <>
      <PageTitle title="背单词">
        <div className="line wordActions">
          <button className="soft" onClick={() => go('kanji')}>
            <Gamepad2 size={19} />
            汉字挑战
          </button>
          <ImportButton />
        </div>
      </PageTitle>
      <section className="panel vocabHead">
        <BookSummary book={book} />
        <div className="vocabActions">
          <button className="secondary" onClick={() => go('books')}>
            <Repeat2 size={18} />
            切换词书
          </button>
          <button className="primary" onClick={() => learn(book, group)}>
            {paused ? '继续背词' : toLearn.length ? '开始背词' : '自由练习'}
            <ArrowRight size={19} />
          </button>
        </div>
      </section>
      <section className="panel sectionPad">
        <div className="row searchBar" ref={listTop}>
          <div className="filters">
            <select
              aria-label="选择课次"
              value={lesson}
              onChange={(e) => {
                setLesson(e.target.value)
                setPage(1)
              }}
            >
              <option value="">全部课次</option>
              {options.map((n) => (
                <option key={n} value={n}>
                  {n ? '第 ' + n + ' 课' : '未分课'}
                </option>
              ))}
            </select>
            <select
              aria-label="学习状态"
              value={filter}
              onChange={(e) => {
                filterBy(e.target.value)
                setPage(1)
              }}
            >
              <option value="all">全部状态</option>
              <option value="learned">已学</option>
              <option value="new">未学</option>
            </select>
            <select
              aria-label="每页词数"
              value={pageSize}
              onChange={(e) => {
                const size = Number(e.target.value)
                setPageSize(size)
                setPage(Math.floor(start / size) + 1)
              }}
            >
              {[5, 10, 20, 50].map((n) => (
                <option key={n} value={n}>
                  每页 {n} 词
                </option>
              ))}
            </select>
          </div>
          <label className="search">
            <Search size={18} />
            <input
              type="search"
              placeholder="搜索单词、读音、释义或标签"
              value={query}
              onChange={(e) => {
                setPage(1)
                search(e.target.value)
              }}
            />
          </label>
        </div>
        <div className="wordTools">
          <p className="small muted" aria-live="polite" aria-atomic="true">
            {pages > 1 && `第 ${start + 1}–${start + visible.length} 个，`}共 {results.length} 个词
            {paused ? (
              ' · 有一轮未完成的学习'
            ) : (
              <>
                {' · '}
                <span>{lesson ? '按所选课次背词' : '按课次顺序背词'}，</span>每轮最多 5 词
              </>
            )}
          </p>
          {pages > 1 && (
            <Pager label="单词列表分页" page={current} pages={pages} onChange={turnPage} />
          )}
        </div>
        {visible.map((c) => (
          <button key={c.key} className="wordRow" onClick={() => select(c)}>
            <b lang="ja">{c.word}</b>
            <span lang="ja">{c.reading}</span>
            <span>{c.meaning}</span>
            <small className={p.records[c.key] ? 'green' : ''}>
              {p.records[c.key] ? '已学' : '未学'}
            </small>
            <ChevronRight size={17} />
          </button>
        ))}
        {!results.length && <Empty title="没有匹配的词条" />}
      </section>
      {selected && <Lookup card={selected} close={() => select(null)} />}
    </>
  )
}
