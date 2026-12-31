import React, { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react'
import {
  ArrowRight,
  Check,
  ChevronLeft,
  CircleHelp,
  Flame,
  Keyboard,
  Pause,
  Play as Start,
  RotateCcw,
  Timer,
  Trophy,
  X,
} from 'lucide-react'
import { Modal, PageTitle, Play, useApp } from '../ui'
import { useChooseBook } from '../books'
import { stopAudio } from '../audio'
import {
  advance,
  createRound,
  duration,
  durations,
  emptyGame,
  limit,
  pause,
  pools,
  questions,
  readings,
  resume,
  scores,
  submitAnswer,
} from './game'
import { normalize, romanize } from './romaji'
import './kanji.css'

const scopes = { all: '全书', learned: '已学', missed: '错词' }
const verdict = { right: '答对了', wrong: '读音不对', skip: '已跳过', timeout: '时间到' }

function Help({ close }) {
  return (
    <Modal title="汉字挑战怎么玩" close={close}>
      <p>
        看到日语单词，用英文字母打出完整读音，按回车提交。答错可以一直重试，倒计时不会重置。答对或时间到才显示读音和释义，随后自动进入下一题。
      </p>
      <div className="kgExamples">
        <div>
          <b lang="ja">山</b>やま <code>yama</code>
        </div>
        <div>
          <b lang="ja">寿司</b>すし <code>sushi / susi</code>
        </div>
        <div>
          <b lang="ja">学校</b>がっこう <code>gakkou / gakkō</code>
        </div>
        <div>
          <b lang="ja">新聞</b>しんぶん <code>shinbun / shimbun</code>
        </div>
        <div>
          <b lang="ja">信用</b>しんよう <code>shin'you / shinnyou</code>
        </div>
      </div>
      <p>大小写都可以。注意长音和促音。同一个词收录了多个读音时，答出其中一个就算对。</p>
      <p>
        答对得 100 分，每连对一题再加 10
        分。限时内答对就能保住连击。超时会中断连击，单词进入游戏错词列表，答对后移除。游戏不改变已学状态和复习日期。
      </p>
      <button className="primary full" onClick={close}>
        知道了
      </button>
    </Modal>
  )
}

function Lobby({ game, back, start }) {
  const { book, shelf, lists, p, change } = useApp()
  const { loading, error, choose } = useChooseBook('kanji')
  const [options, setOptions] = useState(game.settings)
  const [dialog, show] = useState('')
  const items = useMemo(
    () => questions(lists.get(book.book_id), options.mixed),
    [lists, book.book_id, options.mixed],
  )
  const groups = pools(items, p.records, game.missed)
  const group = groups[options.scope]
  const count = Math.min(limit, group.length)
  const paused = game.round
  const noCards = !items.length
    ? '这个范围没有可练的汉字，请换一本词书或调整出题范围。'
    : options.scope === 'learned'
      ? '还没有已学的汉字词。先试试「全书」吧。'
      : '这里暂时没有错词，试试「全书」吧。'
  function update(changes) {
    setOptions({ ...options, ...changes })
  }
  function play() {
    start(group, options)
  }
  function continueGame() {
    change((d) => {
      d.book = paused.book
      resume(d.kanji.round, Date.now())
    })
    window.scrollTo(0, 0)
  }
  return (
    <div className="kgLobby">
      <PageTitle title="汉字挑战" back={back}>
        <button className="link" onClick={() => show('help')}>
          <CircleHelp size={17} />
          玩法说明
        </button>
      </PageTitle>
      {paused && (
        <div className="panel row kgResume">
          <div>
            <b>{paused.title}</b>
            <small>
              第 {paused.index + 1} / {paused.items.length} 题 · 已暂停
            </small>
          </div>
          <button className="soft" onClick={continueGame}>
            <Start size={16} />
            继续挑战
          </button>
        </div>
      )}
      <section className="panel kgSetup">
        <div className="kgScene kgSample">
          <div className="kgRecord">
            <Trophy size={16} />
            最高连击 {game.best}
          </div>
          <div className="kgDemo">
            <strong lang="ja">山</strong>
            <div aria-hidden="true">
              {[...'yama'].map((key, i) => (
                <kbd key={i} style={{ '--i': i }}>
                  {key}
                </kbd>
              ))}
            </div>
          </div>
        </div>
        <div className="kgOptions">
          <h2>看汉字，打罗马音</h2>
          <p className="muted small">每轮最多 {limit} 题，限时内可反复尝试。</p>
          <label className="kgBook">
            出题词书
            <select
              value={loading || book.book_id}
              onChange={(e) => {
                update({ scope: 'all' })
                choose(shelf.find((b) => b.book_id === e.target.value))
              }}
            >
              {shelf.map((b) => (
                <option key={b.book_id} value={b.book_id}>
                  {b.book_title}
                </option>
              ))}
            </select>
          </label>
          {error && (
            <p className="error small" role="alert">
              {error}
            </p>
          )}
          <div className="segmented kgScopes" role="group" aria-label="出题范围">
            {Object.entries(scopes).map(([id, name]) => (
              <button
                key={id}
                className={options.scope === id ? 'active' : ''}
                aria-pressed={options.scope === id}
                onClick={() => update({ scope: id })}
              >
                {name} <span>{loading ? '…' : groups[id].length}</span>
              </button>
            ))}
          </div>
          <label className="row kgToggle">
            <span>
              加入带假名的词<small>例如「食べる」，输入整个词的读音</small>
            </span>
            <input
              type="checkbox"
              checked={options.mixed}
              onChange={(e) => update({ mixed: e.target.checked })}
            />
          </label>
          <div className="row kgDurations">
            <span className="line">
              <Timer size={17} />
              每题限时
            </span>
            <div className="segmented" role="group" aria-label="每题限时">
              {durations.map((seconds) => (
                <button
                  key={seconds}
                  className={duration(options) === seconds ? 'active' : ''}
                  aria-pressed={duration(options) === seconds}
                  onClick={() => update({ seconds })}
                >
                  {seconds} 秒
                </button>
              ))}
            </div>
          </div>
          {!count && !loading && (
            <p role="status" className="muted small">
              {noCards}
            </p>
          )}
          <button
            className="primary full"
            disabled={!!loading || !count}
            onClick={() => (paused ? show('replace') : play())}
          >
            {loading ? '正在加载词书…' : paused ? '开始新一轮' : '开始挑战'}
            {!!count && !loading && <span>· {count} 题</span>} <ArrowRight size={18} />
          </button>
        </div>
      </section>
      <p className="footerNote">错词单独记录，练习不影响原有复习计划。</p>
      {dialog === 'help' && <Help close={() => show('')} />}
      {dialog === 'replace' && (
        <Modal title="开始新一轮？" close={() => show('')}>
          <p>上一轮尚未完成，开始新一轮会替换已暂停的挑战。错词和最高连击会保留。</p>
          <div className="two">
            <button className="secondary" onClick={() => show('')}>
              取消
            </button>
            <button className="primary" onClick={play}>
              开始新一轮
            </button>
          </div>
        </Modal>
      )}
    </div>
  )
}

function Countdown({ deadline, seconds, onTimeout }) {
  const [left, setLeft] = useState(() => Math.max(0, deadline - Date.now()))
  const expire = useEffectEvent(onTimeout)
  useEffect(() => {
    const timer = setInterval(() => {
      const ms = deadline - Date.now()
      if (ms <= 0) {
        clearInterval(timer)
        expire()
      } else setLeft(ms)
    }, 80)
    return () => clearInterval(timer)
  }, [deadline])
  const remaining = Math.ceil(left / 1000)
  const fraction = Math.min(1, left / (seconds * 1000))
  return (
    <div role="timer" className={'kgClock' + (remaining <= 5 ? ' urgent' : '')}>
      <div className="kgDial">
        <svg viewBox="0 0 48 48" aria-hidden="true">
          <circle cx="24" cy="24" r="21" />
          <circle
            cx="24"
            cy="24"
            r="21"
            pathLength="100"
            strokeDasharray="100"
            strokeDashoffset={100 * (1 - fraction)}
          />
        </svg>
        <b key={remaining}>
          {remaining}
          <small>秒</small>
        </b>
      </div>
      <div className="kgTrack">
        <i style={{ transform: 'scaleX(' + fraction + ')' }} />
      </div>
    </div>
  )
}

function Burst() {
  return (
    <div aria-hidden="true" className="kgBurst">
      {Array.from({ length: 22 }, (_, i) => (
        <i
          key={i}
          style={{
            '--angle': (i * 360) / 22 + 'deg',
            '--reach': 24 + ((i * 7) % 16) + 'cqi',
            '--delay': (i % 4) * 35 + 'ms',
          }}
        />
      ))}
    </div>
  )
}

function Feedback({ question, answer, last, next }) {
  const ok = answer.status === 'right'
  const choices = readings(question)
  const match = choices.find((c) => c.reading === answer.reading)
  const [replay, setReplay] = useState(0)
  const delay = ok && !replay ? 1800 : 3500
  const advanceAfterFeedback = useEffectEvent(next)
  useEffect(() => {
    const timer = setTimeout(advanceAfterFeedback, delay)
    return () => clearTimeout(timer)
  }, [delay, replay])
  return (
    <div className="kgFeedback">
      <div role="status">
        <div className={'kgVerdict ' + (ok ? 'good' : 'bad')}>
          {ok ? <Check size={18} /> : <Timer size={18} />} {verdict[answer.status]}
          {!ok && answer.input && <span>你的输入 {answer.input}</span>}
        </div>
        <div className="line kgSolution">
          <b lang="ja">{match.reading}</b>
          <code>{romanize(match.reading).text}</code>
          <Play text={match.reading} onPlay={() => setReplay((n) => n + 1)} />
        </div>
        <p>{match.meaning}</p>
        {choices.length > 1 && (
          <small>
            也接受{' '}
            {choices
              .filter((c) => c !== match)
              .map((c) => c.reading + '（' + romanize(c.reading).text + '）')
              .join('、')}
          </small>
        )}
      </div>
      <button
        className="kgNext full"
        onClick={next}
        onKeyDown={(e) => {
          if (e.repeat) e.preventDefault()
        }}
      >
        <i aria-hidden="true" key={replay} style={{ animationDuration: delay + 'ms' }} />
        {last ? '查看成绩' : '下一题'} <ArrowRight size={16} />
      </button>
    </div>
  )
}

// The app replaces the current page on popstate. Save the input before it unmounts.
function useBeforeBack(handler) {
  const { beforeBack } = useApp()
  useEffect(() => {
    beforeBack.current = handler
    return () => {
      beforeBack.current = null
    }
  }, [beforeBack, handler])
}

function Stage({ round }) {
  const { change, today } = useApp()
  const input = useRef(null)
  const [value, setValue] = useState(round.draft || '')
  const [error, setError] = useState('')
  const [compact, setCompact] = useState(false)
  const { index, answers, items } = round
  const q = items[index],
    a = answers[index]
  const { streak, total } = scores(answers)
  const ok = a?.status === 'right'
  const last = index === items.length - 1
  function send(expired = false) {
    if (a) return
    const now = Date.now()
    const guess = expired ? '' : value.trim()
    if (!expired && now < round.deadline && !/^[a-z'-]*[a-z][a-z'-]*$/.test(normalize(guess))) {
      setError('请用英文字母输入罗马音')
      input.current.focus()
      return
    }
    const saved = change((d) => submitAnswer(d, index, guess, today, now))
    if (!saved) return
    setValue('')
    if (!saved.kanji.round.answers[index]) {
      setError('读音不对，再试一次')
      input.current.focus()
    } else setError('')
  }
  function next() {
    stopAudio()
    change((d) => advance(d.kanji?.round, index, Date.now()))
    if (!last) input.current?.focus({ preventScroll: true })
    window.scrollTo(0, 0)
  }
  function suspend() {
    stopAudio()
    change((d) => {
      if (d.kanji?.round) pause(d.kanji.round, Date.now(), input.current?.value)
    })
  }
  useBeforeBack(suspend)
  useEffect(() => {
    if (!a && round.deadline == null) change((d) => resume(d.kanji.round, Date.now()))
    const hide = () => {
      if (document.hidden) suspend()
    }
    const viewport = window.visualViewport
    const resize = () => setCompact((viewport?.height ?? window.innerHeight) < 555)
    resize()
    const target = viewport || window
    target.addEventListener('resize', resize)
    document.addEventListener('visibilitychange', hide)
    return () => {
      target.removeEventListener('resize', resize)
      document.removeEventListener('visibilitychange', hide)
      stopAudio()
    }
  }, [])
  return (
    <div className={compact ? 'kgRound kgCompact' : 'kgRound'}>
      <div className="row kgRoundTop">
        <button className="link" onClick={suspend}>
          <Pause size={17} />
          暂停
        </button>
        <strong>{round.title}</strong>
        <span>
          {index + 1} / {items.length}
        </span>
      </div>
      <section className="panel kgBoard">
        <div className="kgSteps" aria-hidden="true">
          {items.map((item, i) => (
            <i key={i} className={answers[i]?.status || (i === index ? 'now' : '')} />
          ))}
        </div>
        <div className={'kgScene kgPrompt ' + (a ? (ok ? 'kgWin' : 'kgExpired') : '')}>
          <div className="row kgMetrics">
            <span key={'score' + total}>
              <Trophy size={18} />
              {total} 分
            </span>
            <span key={streak} className={streak ? 'lit' : ''}>
              <Flame size={19} />
              连击 {streak}
            </span>
          </div>
          {!a && round.deadline != null && (
            <Countdown
              key={index}
              deadline={round.deadline}
              seconds={duration(round.settings)}
              onTimeout={() => send(true)}
            />
          )}
          {a && (
            <div className="kgStamp" aria-hidden="true">
              {ok ? <Check /> : <Timer />}
            </div>
          )}
          {ok && <Burst />}
          <h1
            key={q.word}
            lang="ja"
            aria-label={q.word}
            style={{ '--chars': Math.max([...q.word].length, 3) }}
          >
            {[...q.word].map((char, i) => (
              <span key={i} style={{ '--i': Math.min(i, 5) }}>
                {char}
              </span>
            ))}
          </h1>
          {ok && <b className="kgPoints">+{100 + 10 * (streak - 1)}</b>}
        </div>
        <div className="kgControls">
          {/* Keep one input mounted between words so a phone keyboard can stay open. */}
          <form
            className={'kgForm' + (a ? ' kgWaiting' : '')}
            onSubmit={(e) => {
              e.preventDefault()
              if (a) next()
              else send()
            }}
          >
            <label className="kgEntry">
              <Keyboard size={22} />
              <input
                ref={input}
                value={value}
                aria-label={a ? '回车继续' : '罗马音'}
                type="text"
                placeholder="输入罗马音"
                lang="en"
                autoCapitalize="none"
                autoComplete="off"
                autoCorrect="off"
                spellCheck={false}
                maxLength={320}
                autoFocus
                tabIndex={a ? -1 : 0}
                aria-readonly={!!a}
                enterKeyHint="go"
                aria-invalid={!!error}
                onChange={(e) => {
                  if (a) return
                  setError('')
                  setValue(e.target.value)
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && (e.repeat || e.nativeEvent.isComposing))
                    e.preventDefault()
                }}
              />
            </label>
            {!a && (
              <>
                <div className="kgTip">
                  {error ? (
                    <span key={round.retries} role="alert">
                      <X size={15} />
                      {error}
                    </span>
                  ) : (
                    '按回车提交，限时内可以反复尝试'
                  )}
                </div>
                <button
                  className="primary full kgSubmit"
                  type="submit"
                  onMouseDown={(e) => e.preventDefault()}
                >
                  提交答案
                  <ArrowRight size={18} />
                </button>
              </>
            )}
          </form>
          {a && <Feedback answer={a} question={q} last={last} next={next} />}
        </div>
      </section>
    </div>
  )
}

function Results({ round, start }) {
  const { p, change, lists, book } = useApp()
  const { answers, items, settings } = round
  const { correct, best, total } = scores(answers)
  const missed = items.filter((q, i) => answers[i].status !== 'right')
  const nextPool = useMemo(() => {
    const cards = questions(lists.get(book.book_id), settings.mixed)
    return pools(cards, p.records, p.kanji.missed)[settings.scope]
  }, [lists, book.book_id, settings, p.records, p.kanji.missed])
  function leave() {
    change((d) => {
      d.kanji.round = null
      if (!nextPool.length) d.kanji.settings = { ...settings, scope: 'all' }
    })
    window.scrollTo(0, 0)
  }
  useBeforeBack(leave)
  return (
    <div className="kgRound kgResults">
      <button className="link" onClick={leave}>
        <ChevronLeft size={18} />
        返回挑战
      </button>
      <section className="panel kgBoard">
        <div className="kgScene kgFinish">
          {correct > 0 && <Burst />}
          <Trophy size={30} />
          <h1>{missed.length ? '本轮完成' : '全对通关！'}</h1>
          <b>{total} 分</b>
          <span>
            答对 {correct} / {items.length}　·　最高连击 {best}
          </span>
        </div>
        <div className="kgRecap">
          <div className="two">
            {missed.length > 0 && (
              <button className="secondary" onClick={() => start(missed, settings)}>
                <RotateCcw size={17} />
                再练错词
              </button>
            )}
            <button
              className="primary"
              onClick={nextPool.length ? () => start(nextPool, settings) : leave}
            >
              {nextPool.length ? '再来一轮' : '返回选词'}
              <ArrowRight size={17} />
            </button>
          </div>
          <h2>本轮回顾</h2>
          {items.map((q, i) => {
            const answer = answers[i],
              ok = answer.status === 'right'
            const c = readings(q).find((c) => c.reading === answer.reading)
            return (
              <div className="line kgRecapRow" key={q.word}>
                {ok ? <Check size={18} className="good" /> : <X size={18} className="bad" />}
                <div className="grow">
                  <b lang="ja">{q.word}</b>　<span lang="ja">{c.reading}</span>　
                  <code>{romanize(c.reading).text}</code>
                  <small>{c.meaning}</small>
                  {ok && answer.retries > 0 && (
                    <small className="good">第 {answer.retries + 1} 次答对</small>
                  )}
                  {!ok && (
                    <small className="bad">
                      {verdict[answer.status]} {answer.input}
                    </small>
                  )}
                </div>
                <Play text={c.reading} />
              </div>
            )
          })}
        </div>
      </section>
    </div>
  )
}

export default function Kanji({ back }) {
  const { p, book, change } = useApp()
  const game = p.kanji || emptyGame()
  const { round } = game
  function start(group, settings) {
    if (!group.length) return
    stopAudio()
    change((d) => {
      d.kanji ??= emptyGame()
      d.kanji.settings = settings
      d.kanji.round = createRound(group, book, settings, Date.now())
    })
    window.scrollTo(0, 0)
  }
  if (!round || round.paused) return <Lobby game={game} start={start} back={back} />
  if (round.index === round.items.length) return <Results round={round} start={start} />
  return <Stage round={round} />
}
