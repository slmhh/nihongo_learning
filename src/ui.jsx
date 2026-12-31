import React, { createContext, useContext, useEffect, useRef, useState } from 'react'
import { X, Volume2, VolumeX, ArrowLeft, ChevronLeft, ChevronRight } from 'lucide-react'
import { illustrations, shortDate, markHint } from './learning'

export const Context = createContext(null)
export const useApp = () => useContext(Context)
export const Art = ({ id, size = 54 }) => (
  <span
    aria-hidden="true"
    className="art"
    style={{
      width: size,
      height: size,
      backgroundPosition: `${((id % 4) * 100) / 3}% ${(Math.floor(id / 4) * 100) / 3}%`,
    }}
  />
)
export const Progress = ({ value, total }) => (
  <div
    className="progress"
    role="progressbar"
    aria-label="学习进度"
    aria-valuenow={value}
    aria-valuemin={0}
    aria-valuemax={total}
  >
    <i style={{ width: `${total ? (value / total) * 100 : 0}%` }} />
  </div>
)
export function Sound() {
  const { p, toggleSound } = useApp()
  return (
    <button
      className="icon"
      onClick={toggleSound}
      title={p.muted ? '开启声音' : '静音'}
      aria-label={p.muted ? '开启声音' : '静音'}
    >
      {p.muted ? <VolumeX /> : <Volume2 />}
    </button>
  )
}
export function Pager({ label, page, pages, onChange }) {
  function jump(input) {
    const value = input.valueAsNumber
    if (Number.isInteger(value) && value >= 1 && value <= pages) onChange(value)
    else input.value = page
  }
  return (
    <div className="wordPager" role="group" aria-label={label}>
      <button className="secondary" disabled={page === 1} onClick={() => onChange(page - 1)}>
        <ChevronLeft size={17} />
        上一页
      </button>
      <label>
        <input
          key={page}
          type="number"
          inputMode="numeric"
          min={1}
          max={pages}
          defaultValue={page}
          aria-label="跳转到页码"
          onFocus={(e) => e.target.select()}
          onBlur={(e) => jump(e.target)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') e.target.value = page
            if (e.key === 'Enter' || e.key === 'Escape') e.target.blur()
          }}
        />
        / {pages} 页
      </label>
      <button className="secondary" disabled={page === pages} onClick={() => onChange(page + 1)}>
        下一页
        <ChevronRight size={17} />
      </button>
    </div>
  )
}
export function Modal({ title, close, children }) {
  const ref = useRef()
  useEffect(() => {
    const el = ref.current
    el.showModal()
    return () => el.close()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <div className="modal">
        <div className="row">
          <h2>{title}</h2>
          <button aria-label="关闭" className="icon" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
export function Empty({ title, children, art = 15 }) {
  return (
    <div className="empty">
      <Art id={art} size={92} />
      <h3>{title}</h3>
      {children}
    </div>
  )
}
export function Play({ text, url, label = '播放发音', onPlay }) {
  const { playSound } = useApp()
  return (
    <button
      className="sound icon"
      title={label}
      aria-label={label}
      onClick={() => {
        playSound(text, url)
        onPlay?.()
      }}
    >
      <Volume2 size={21} />
    </button>
  )
}
export function PageTitle({ title, children, back }) {
  return (
    <div className="pageTitle row">
      <div className="line">
        {back && (
          <button className="icon" onClick={back} aria-label="返回">
            <ArrowLeft />
          </button>
        )}
        <h1>{title}</h1>
      </div>
      {children}
    </div>
  )
}
export function CardDetail({ card: c }) {
  const { p } = useApp()
  const [failed, setFailed] = useState(false)
  const art = illustrations[c.key]
  return (
    <div className="detail">
      {c.image_url && p.allowMedia && !failed ? (
        <img
          className="wordImage"
          alt="词条配图"
          onError={() => setFailed(true)}
          referrerPolicy="no-referrer"
          src={c.image_url}
        />
      ) : (
        art != null && <Art id={art} size={106} />
      )}
      <div className="wordhero">
        <strong lang="ja">{c.reading}</strong>
        <Play text={c.reading} url={c.audio_url} />
      </div>
      {c.word !== c.reading && (
        <div lang="ja" className="wordForm">
          {c.word}
        </div>
      )}
      <div className="wordMeaning">
        {c.pos && <span className="chip">{c.pos}</span>}
        <span>{c.meaning}</span>
      </div>
      {c.example_ja && (
        <div className="example">
          <div lang="ja">{c.example_ja}</div>
          <small>{c.example_zh}</small>
        </div>
      )}
      {c.note && <p className="muted">{c.note}</p>}
      {c.confusable_ids && <Similar c={c} />}
      {(c.image_url || c.audio_url) && !p.allowMedia && (
        <small>外部媒体已关闭，可在头像菜单中开启。</small>
      )}
    </div>
  )
}
function Similar({ c }) {
  const { cards } = useApp()
  return (
    <p className="muted small">
      易混词　
      {c.confusable_ids
        .map((id) => cards.get(c.book + '/' + id))
        .filter(Boolean)
        .map((e) => e.reading + '（' + e.meaning + '）')
        .join('、')}
    </p>
  )
}
export function LevelCredit() {
  return (
    <>
      改编自{' '}
      <a href="https://github.com/5mdld/anki-jlpt-decks" target="_blank" rel="noreferrer">
        egg rolls
      </a>
      ，按{' '}
      <a href="https://creativecommons.org/licenses/by-nc/4.0/" target="_blank" rel="noreferrer">
        CC BY-NC 4.0
      </a>{' '}
      许可使用
    </>
  )
}
export function Lookup({ card: c, close }) {
  const { p, change, today, notify } = useApp()
  const [note, setNote] = useState(p.notes[c.key] || '')
  useEffect(() => {
    if (p.records[c.key]?.due <= today) change((d) => markHint(d, c.key, today))
  }, [c.key])
  return (
    <Modal title="单词详情" close={close}>
      <CardDetail card={c} />
      {c.tags && (
        <div className="center tags">
          {c.tags.map((tag) => (
            <span className="chip" key={tag}>
              {tag}
            </span>
          ))}
        </div>
      )}
      {c.source && (
        <p className="small muted">
          来源　
          {c.source.startsWith('改编自 egg rolls · https://github.com/5mdld/anki-jlpt-decks') ? (
            <LevelCredit />
          ) : (
            c.source
          )}
        </p>
      )}
      <p className="muted">
        {p.records[c.key] ? '下次复习　' + shortDate(p.records[c.key].due) : '还未学习这个词'}
      </p>
      <label>
        我的笔记
        <textarea
          maxLength={1000}
          placeholder="写下记忆方法或例句…"
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </label>
      <button
        className="primary full"
        onClick={() => {
          change((d) => {
            d.notes[c.key] = note
          })
          notify('笔记已更新')
          close()
        }}
      >
        保存笔记
      </button>
    </Modal>
  )
}
export function BookSummary({ book: b, compact = false }) {
  const { p, lists } = useApp()
  const list = lists.get(b.book_id)
  const done = list?.filter((c) => p.records[c.key]).length ?? 0
  const total = list?.length ?? b.count
  return (
    <div className={'bookInfo ' + (compact ? 'compact' : '')}>
      {b.level ? (
        <span className="levelCover" data-level={b.level} aria-hidden="true">
          <span>JLPT</span>
          <b>{b.level}</b>
          <svg width="70" height="28" viewBox="0 0 70 28" fill="none">
            <circle cx="49" cy="10" r="6" fill="#ffd7a2" />
            <path d="M0 24L19 15L33 3L44 14L70 23V28H0Z" fill="white" opacity=".34" />
            <path d="M20 15L33 3L44 14L36 11L32 14L29 11Z" fill="white" opacity=".95" />
            <path d="M0 17L29 26L70 14V28H0Z" fill="#183148" opacity=".28" />
          </svg>
        </span>
      ) : (
        <Art id={14} size={compact ? 74 : 82} />
      )}
      <div className="grow">
        <h3>{b.book_title}</h3>
        <small>
          已学 {done} / {total} 词
        </small>
        <Progress value={done} total={total} />
      </div>
    </div>
  )
}
