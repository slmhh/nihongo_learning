import React, { useEffect, useRef, useState } from 'react'
import { Pause, Play, RotateCcw, ZoomIn, ZoomOut, Headphones } from 'lucide-react'
import { useApp } from '../ui'
import { loadFile } from './files'

function ImageSlice({ pdf, crop, label, fail }) {
  const canvas = useRef(null)
  const [ready, setReady] = useState(false)
  useEffect(() => {
    let cancelled = false,
      render
    Promise.all([pdf.getPage(crop[0]), import('./pdf')])
      .then(async ([page, { renderCrop }]) => {
        if (cancelled) return
        render = renderCrop(page, canvas.current, crop)
        await render.promise
        if (!cancelled) setReady(true)
      })
      .catch(() => {
        if (!cancelled) fail(true)
      })
    return () => {
      cancelled = true
      render?.cancel()
    }
  }, [pdf, crop, fail])
  return (
    <>
      {!ready && (
        <p role="status" className="muted">
          正在显示题目…
        </p>
      )}
      <canvas ref={canvas} hidden={!ready} aria-label={label} role="img" />
    </>
  )
}

function Sheet({ year, question, onImport }) {
  const [pdf, setPdf] = useState()
  const [failed, fail] = useState(false)
  const [zoom, zoomIn] = useState(false)
  const [attempt, retry] = useState(0)
  const { section, label, crops } = question
  useEffect(() => {
    let cancelled = false,
      task
    Promise.all([loadFile(year, section).then((b) => b.arrayBuffer()), import('./pdf')])
      .then(async ([bytes, { openPaper }]) => {
        if (cancelled) return
        task = openPaper(bytes)
        const doc = await task.promise
        if (!cancelled) setPdf(doc)
      })
      .catch(() => {
        if (!cancelled) fail(true)
      })
    return () => {
      cancelled = true
      task?.destroy()
    }
  }, [year, section, attempt])
  if (failed)
    return (
      <Unavailable
        retry={() => {
          fail(false)
          setPdf(null)
          retry(attempt + 1)
        }}
        onImport={onImport}
      />
    )
  if (!pdf)
    return (
      <p className="muted examLoading" role="status">
        正在加载题本…
      </p>
    )
  return (
    <div className="examSheet">
      <div className="line examZoomControls">
        {zoom && <small>左右滑动查看</small>}
        <button className="link" aria-pressed={zoom} onClick={() => zoomIn(!zoom)}>
          {zoom ? <ZoomOut size={17} /> : <ZoomIn size={17} />}
          {zoom ? '还原' : '放大题目'}
        </button>
      </div>
      <div
        className="examViewport"
        key={question.index}
        onClick={(event) => {
          const view = event.currentTarget
          const x = event.clientX - view.getBoundingClientRect().left
          const ratio = x / view.clientWidth
          zoomIn(!zoom)
          if (!zoom)
            requestAnimationFrame(() => {
              view.scrollLeft = ratio * view.scrollWidth - x
            })
        }}
      >
        <div className={zoom ? 'examZoom' : ''}>
          {crops.map((crop, i) => (
            <ImageSlice
              key={i}
              pdf={pdf}
              crop={crop}
              label={label + ' 原卷第 ' + crop[0] + ' 页'}
              fail={fail}
            />
          ))}
        </div>
      </div>
    </div>
  )
}

function Unavailable({ retry, onImport }) {
  return (
    <div className="examError" role="alert">
      <p>资料加载失败，请重试或从本地 N5 压缩包导入。已选答案会保留。</p>
      <div className="line">
        <button className="secondary" onClick={retry}>
          重试
        </button>
        <button className="soft" onClick={onImport}>
          导入试卷
        </button>
      </div>
    </div>
  )
}

const time = (s) => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0')

function Listening({ year, cue, onImport }) {
  const { p, toggleSound } = useApp()
  const el = useRef(null)
  const [playing, setPlaying] = useState(false)
  const [position, setPosition] = useState(0)
  const [ready, setReady] = useState(false)
  const [failed, fail] = useState(false)
  const [attempt, retry] = useState(0)
  const { start, end, file } = cue
  const length = end - start
  useEffect(() => {
    const audio = el.current
    let stopped = false,
      url
    loadFile(year, file)
      .then((blob) => {
        if (stopped) return
        url = URL.createObjectURL(blob)
        audio.src = url
      })
      .catch(() => {
        if (!stopped) fail(true)
      })
    return () => {
      stopped = true
      audio.pause()
      audio.removeAttribute('src')
      audio.load()
      if (url) URL.revokeObjectURL(url)
    }
  }, [year, file, attempt])
  useEffect(() => {
    if (p.muted) el.current.pause()
  }, [p.muted])
  function seek(value) {
    el.current.currentTime = start + value
    setPosition(value)
  }
  function play(fromStart) {
    const audio = el.current
    if (!fromStart && !audio.paused) return audio.pause()
    if (p.muted) toggleSound()
    if (fromStart || audio.currentTime < start || audio.currentTime >= end - 0.1) seek(0)
    audio.play().catch((e) => {
      if (e.name !== 'AbortError') fail(true)
    })
  }
  return (
    <div className="examListening">
      <audio
        ref={el}
        preload="metadata"
        onLoadedMetadata={() => {
          seek(0)
          setReady(true)
        }}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onError={() => {
          if (el.current?.hasAttribute('src')) fail(true)
        }}
        onTimeUpdate={({ currentTarget: a }) => {
          if (a.currentTime >= end) a.pause()
          setPosition(Math.max(0, Math.min(length, a.currentTime - start)))
        }}
      />
      {failed ? (
        <Unavailable
          retry={() => {
            fail(false)
            setReady(false)
            retry(attempt + 1)
          }}
          onImport={onImport}
        />
      ) : (
        <>
          <div className="line">
            <Headphones size={18} />
            <strong>{ready ? '本题听力' : '正在加载听力…'}</strong>
            <small>
              {time(position)} / {time(length)}
            </small>
          </div>
          <div className="line">
            <button
              className="primary"
              disabled={!ready}
              onClick={() => play(false)}
              aria-label={playing ? '暂停听力' : '播放听力'}
            >
              {playing ? <Pause size={20} /> : <Play size={20} />}
            </button>
            <input
              type="range"
              aria-label="听力进度"
              min="0"
              max={length}
              step="0.1"
              value={position}
              disabled={!ready}
              onChange={(e) => seek(e.target.valueAsNumber)}
            />
            <button className="link" disabled={!ready} onClick={() => play(true)}>
              <RotateCcw size={16} /> 重听
            </button>
          </div>
        </>
      )}
    </div>
  )
}

export default function Media({ year, question, onImport }) {
  return (
    <>
      {question.audio && (
        <Listening key={question.index} year={year} cue={question.audio} onImport={onImport} />
      )}
      {question.crops.length > 0 && (
        <Sheet key={question.section} year={year} question={question} onImport={onImport} />
      )}
    </>
  )
}
