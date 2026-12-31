import React, { useEffect, useMemo, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  House,
  Layers,
  RotateCcw,
  BookOpen,
  Settings,
  ChevronRight,
  ClipboardCheck,
} from 'lucide-react'
import { Context, useApp, Modal, Art, Sound, Empty } from './ui'
import { restore, store, checkpoint, committed } from './storage'
import { bookshelf } from './library'
import { stopAudio, play } from './audio'
import {
  initial,
  starter,
  catalog,
  day,
  dueKeys,
  start,
  spend,
  lessons,
  courseRun,
  shortDate,
  reviewRun,
  studyRun,
} from './learning'
import { Home, Kana, Review } from './dashboard'
import { Books, Vocabulary, ImportDialog } from './books'
import { Session, Summary } from './session'
import './style.css'

const Exams = React.lazy(() => import('./exams/Exams'))
const Kanji = React.lazy(() => import('./kanji/Kanji'))

const tabs = [
  ['home', '今日学习', House, Home],
  [
    'kana',
    '五十音',
    () => (
      <b lang="ja" className="glyph" aria-hidden="true">
        あ
      </b>
    ),
    Kana,
  ],
  ['vocab', '背单词', Layers, Vocabulary],
  ['review', '复习', RotateCcw, Review],
  ['exam', '在线做题', ClipboardCheck, Exams],
  ['books', '我的词书', BookOpen, Books],
]
const route = () => location.hash.slice(1) || 'home'
const saveError = '本次进度无法保存，请检查浏览器存储空间。'
function App({ data, error }) {
  const [books, setBooks] = useState(data.books)
  const [p, setP] = useState(data.progress)
  const mem = useRef(p),
    writes = useRef(Promise.resolve()),
    messageTimer = useRef()
  const [page, setPage] = useState(route())
  const [modal, setModal] = useState('')
  const [message, notifyNow] = useState('')
  const [issue, warn] = useState(error)
  const [today, setToday] = useState(day())
  const { lists, cards } = useMemo(() => catalog(books), [books])
  const due = useMemo(() => dueKeys(p, today), [p, today])
  const shelf = useMemo(() => bookshelf(books), [books])
  const book = shelf.find((b) => b.book_id === p.book && b.entries) || starter
  const upcoming = lessons.find((l) => !p.lessons.includes(l.number))
  const [audioIssue, setAudioIssue] = useState(false)
  const pendingImport = useRef(false)
  const returnFromGame = useRef('vocab')
  const beforeBack = useRef(null)
  function go(to, replace = false) {
    if (to === 'kanji' && page !== 'kanji') returnFromGame.current = page
    stopAudio()
    setModal('')
    if (route() !== to) history[replace ? 'replaceState' : 'pushState'](null, '', '#' + to)
    setPage(to)
    window.scrollTo(0, 0)
    setToday(day())
  }
  function notify(text) {
    clearTimeout(messageTimer.current)
    notifyNow(text)
    messageTimer.current = setTimeout(() => notifyNow(''), 2900)
  }
  function change(edit) {
    if (pendingImport.current) return
    const draft = structuredClone(mem.current)
    edit(draft)
    mem.current = draft
    setP(draft)
    const id = checkpoint(draft)
    writes.current = writes.current
      .then(() => store(draft))
      .then(() => committed(id))
      .catch((err) => warn(err.message.includes('其他页面') ? err.message : saveError))
    return draft
  }
  async function saveBook(b, { builtin = false, destination = 'vocab' } = {}) {
    if (pendingImport.current) return
    pendingImport.current = true
    try {
      await writes.current
      const draft = { ...mem.current, book: b.book_id }
      await store(draft, b)
      mem.current = draft
      setP(draft)
      setBooks((prev) => [...prev.filter((x) => x.book_id !== b.book_id), b])
      go(destination)
      if (!builtin) notify('已导入「' + b.book_title + '」')
    } finally {
      pendingImport.current = false
    }
  }
  function toggleSound() {
    stopAudio()
    const d = change((p) => {
      p.muted = !p.muted
    })
    setAudioIssue(false)
    notify(d?.muted ? '已切换到静音练习' : '声音已开启')
  }
  function playSound(text, url, onPlay) {
    if (mem.current.muted)
      change((d) => {
        d.muted = false
      })
    setAudioIssue(false)
    play(
      text,
      mem.current,
      () => {
        setAudioIssue(true)
        notify('暂时无法播放，可继续文字练习')
      },
      url,
      onPlay,
    )
  }
  function begin(run) {
    if (!run?.steps.length) return
    if (run.id === 'practice' || run.id === 'kana') {
      const prev = p.runs.find((s) => s.id === run.id)
      if (prev && run !== prev) {
        if (!window.confirm('已有一轮同类练习，放弃这一轮并重新出题吗？已学记录会保留。')) return
        change((d) => {
          d.runs = d.runs.filter((s) => s.id !== run.id)
        })
      }
    }
    change((d) => start(d, run))
    setAudioIssue(false)
    go('study')
  }
  function course(l) {
    begin(courseRun(l, cards, p, today))
  }
  function learn(b = book, group = lists.get(b.book_id)) {
    const unlearned = group.filter((c) => !p.records[c.key])
    const current = p.runs.find((s) => s.id === 'learn-' + b.book_id)
    if (current) return begin(current)
    if (!unlearned.length)
      return begin(
        reviewRun(
          group.map((c) => c.key),
          cards,
          true,
          b.book_title,
        ),
      )
    begin(studyRun(b, unlearned))
  }
  function review() {
    const r = p.runs.find((s) => s.id === 'review')
    if (r) begin(r)
    else if (due.length) begin(reviewRun(due, cards))
    else go('review')
  }
  useEffect(() => {
    const onBack = () => {
      beforeBack.current?.()
      stopAudio()
      setModal('')
      setPage(route())
      window.scrollTo(0, 0)
    }
    const refresh = () => setToday(day())
    const interval = setInterval(refresh, 15000)
    window.addEventListener('focus', refresh)
    window.addEventListener('popstate', onBack)
    return () => {
      clearInterval(interval)
      window.removeEventListener('focus', refresh)
      window.removeEventListener('popstate', onBack)
    }
  }, [])
  useEffect(() => {
    document.title =
      '日语小步 · ' +
      (page === 'kanji' ? '汉字挑战' : tabs.find((t) => t[0] === page)?.[1] || '学习练习')
    if (page !== 'study') return
    let last = Date.now()
    function tick() {
      if (!document.hidden && mem.current.runs[0]) {
        const seconds = Math.floor((Date.now() - last) / 1000)
        if (seconds > 0) change((d) => spend(d, Math.min(seconds, 10), day()))
      }
      last = Date.now()
    }
    const timer = setInterval(tick, 5000)
    document.addEventListener('visibilitychange', tick)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [page])
  let View = tabs.find((t) => t[0] === page)?.[3] || Home
  if (page === 'study' && p.runs.length) View = Session
  if (page === 'kanji') View = Kanji
  if (page === 'summary' && p.history.length) View = Summary
  return (
    <Context.Provider
      value={{
        p,
        books,
        shelf,
        book,
        today,
        change,
        notify,
        go,
        beforeBack,
        begin,
        learn,
        saveBook,
        course,
        review,
        due,
        upcoming,
        lists,
        cards,
        setModal,
        toggleSound,
        playSound,
        audioIssue,
        setAudioIssue,
      }}
    >
      {View !== Session && !(View === Kanji && p.kanji?.round && !p.kanji.round.paused) && (
        <header className="header">
          <div className="wrap headerIn">
            <button className="brand" onClick={() => go('home')}>
              <img alt="" src="./fuji.svg" />
              日语小步
            </button>
            <nav>
              {tabs.map(([id, label, Icon]) => (
                <button
                  key={id}
                  aria-label={label}
                  onClick={() => go(id)}
                  aria-current={page === id ? 'page' : undefined}
                >
                  <Icon size={20} />
                  {label}
                  {id === 'review' && due.length > 0 && <i />}
                </button>
              ))}
            </nav>
            <div className="tools">
              <Sound />
              <button
                className="icon"
                title="学习设置"
                aria-label="学习设置"
                onClick={() => setModal('settings')}
              >
                <Settings size={21} />
              </button>
              <button
                className="avatar"
                title="学习记录"
                aria-label="学习记录"
                onClick={() => setModal('stats')}
              >
                <Art id={7} size={38} />
              </button>
            </div>
          </div>
        </header>
      )}
      {issue && (
        <div className="alert" role="alert">
          {issue}
        </div>
      )}
      <main className="wrap" key={page}>
        <React.Suspense fallback={<p role="status">正在加载…</p>}>
          {View === Kanji ? <Kanji back={() => go(returnFromGame.current)} /> : <View />}
        </React.Suspense>
      </main>
      {modal === 'import' && <ImportDialog save={saveBook} />}
      {modal === 'settings' && <SettingsDialog />}
      {modal === 'stats' && <Stats />}
      {message && !modal && (
        <div className="toast" role="status">
          {message}
        </div>
      )}
    </Context.Provider>
  )
}

function SettingsDialog() {
  const { p, change, setModal, toggleSound } = useApp()
  const [confirm, setConfirm] = useState(false)
  return (
    <Modal title="学习设置" close={() => setModal('')}>
      <label className="row setting">
        练习声音
        <input type="checkbox" checked={!p.muted} onChange={toggleSound} />
      </label>
      <label className="row setting">
        允许词书加载外部图片和音频
        <input
          type="checkbox"
          checked={p.allowMedia}
          onChange={() =>
            change((d) => {
              d.allowMedia = !d.allowMedia
            })
          }
        />
      </label>
      <p className="muted">
        学习进度仅保存在当前浏览器。更换设备或清除网站数据后，进度可能丢失。外部媒体会向词书提供的网址发起请求，请仅为可信词书开启。
      </p>
      <p className="muted small">
        内置日语发音由 Open JTalk 和{' '}
        <a href="./audio/Mei-license.txt" target="_blank" rel="noreferrer">
          HTS Voice Mei
        </a>{' '}
        合成。© Nagoya Institute of Technology ·{' '}
        <a href="https://creativecommons.org/licenses/by/3.0/" target="_blank" rel="noreferrer">
          CC BY 3.0
        </a>
      </p>
      {confirm ? (
        <>
          <p>将清空学习进度、笔记、复习计划、答卷和练习记录。导入的词书会保留。此操作无法撤销。</p>
          <div className="line">
            <button className="secondary" onClick={() => setConfirm(false)}>
              取消
            </button>
            <button
              className="primary"
              onClick={() => {
                change((d) => Object.assign(d, initial()))
                setModal('')
              }}
            >
              确认清空
            </button>
          </div>
        </>
      ) : (
        <button className="link" onClick={() => setConfirm(true)}>
          清空学习记录
        </button>
      )}
    </Modal>
  )
}
function Stats() {
  const { p, setModal, go } = useApp()
  return (
    <Modal title="学习记录" close={() => setModal('')}>
      <div className="metricRow">
        <span>
          学习天数 <b>{Object.keys(p.dayLog).length}</b>
        </span>
        <span>
          学过假名 <b>{Object.keys(p.seen).length}</b>
        </span>
        <span>
          已学词汇 <b>{Object.keys(p.records).length}</b>
        </span>
      </div>
      {Object.keys(p.dayLog).length === 0 ? (
        <Empty title="完成一题，留下第一步">
          <button className="secondary" onClick={() => go('home')}>
            去学习
          </button>
        </Empty>
      ) : (
        <>
          <div className="row log">
            <span>日期</span>
            <span>学习用时</span>
            <span>首答正确 / 总题</span>
          </div>
          {Object.entries(p.dayLog)
            .reverse()
            .map(([k, v]) => (
              <div key={k} className="row log">
                <span>{shortDate(k)}</span>
                <span>
                  {Math.floor(v.seconds / 60)} 分 {v.seconds % 60} 秒
                </span>
                <span>
                  {v.correct} / {v.answers}
                </span>
              </div>
            ))}
        </>
      )}
      {p.history.length > 0 && (
        <button className="link" onClick={() => go('summary')}>
          上次练习小结 <ChevronRight />
        </button>
      )}
    </Modal>
  )
}

const root = createRoot(document.getElementById('root'))
restore()
  .then((data) => root.render(<App data={data} />))
  .catch(() =>
    root.render(<App error={saveError} data={{ books: [starter], progress: initial() }} />),
  )
