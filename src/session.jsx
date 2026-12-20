import React, { useState, useEffect, useRef } from 'react'
import { ArrowRight, CheckCircle2, Delete, Lightbulb, Volume2, X, AlertCircle } from 'lucide-react'
import { Art, CardDetail, Modal, Progress, Play, Sound, useApp } from './ui'
import { answer, next, day, shortDate, markHint, illustrations } from './learning'
import { kanaByChar } from './kana'
import { stopAudio } from './audio'

export function Session() {
  const { p, change, cards, go, audioIssue, setAudioIssue, playSound, notify } = useApp()
  const s = p.runs[0],
    q = s.steps[s.index],
    card = cards.get(q.key),
    result = s.feedback
  const [leaving, leave] = useState(false)
  const last = useRef(-Infinity)
  const silent = p.muted || audioIssue
  useEffect(() => {
    window.scrollTo(0, 0)
    return stopAudio
  }, [s.index])
  function edit(fn) {
    const draft = change((d) => {
      const curr = d.runs[0]
      if (curr?.id !== s.id || curr.index !== s.index || !!curr.feedback !== !!result) return
      fn(d, curr)
    })
    if (!draft?.runs.some((r) => r.id === s.id)) go('summary', true)
  }
  function advance() {
    setAudioIssue(false)
    edit((d) => next(d, day()))
  }
  function submit(value, skip = false) {
    if (performance.now() - last.current < 240 && !s.text && q.type === 'spell' && !value) return
    if (!silent && ['listen', 'transfer', 'hearWord'].includes(q.type) && !s.played && !skip) {
      notify('请先点一下播放键，听完再答。')
      return
    }
    last.current = performance.now()
    stopAudio()
    edit((d) => answer(d, value, day(), !silent, skip))
  }
  function hint() {
    edit((d, r) => {
      r.hint = true
      if (q.key) markHint(d, q.key, day())
    })
  }
  const proceed = (
    <button className="primary full" onClick={advance}>
      {s.index + 1 === s.steps.length ? '查看小结' : '下一步'}
      <ArrowRight size={18} />
    </button>
  )
  const listen = (
    <button
      className="listen"
      aria-label="播放题目"
      onClick={() =>
        playSound(q.answer, null, () =>
          edit((d, r) => {
            r.played = true
          }),
        )
      }
    >
      <Volume2 size={42} />
    </button>
  )
  const reveal = q.type === 'debrief'
  const spelling = q.type === 'spell' || q.type === 'transfer'
  const review = s.mode === 'review' && !q.retry
  const transfer = q.type === 'transfer'
  const spellTitle = transfer
    ? '拼出听到的新组合'
    : review
      ? '还记得这个词吗？'
      : q.retry
        ? '再拼一次'
        : '看中文，拼出单词'
  return (
    <div className="session">
      <div className="row sessionTop">
        <button className="icon" aria-label="暂停学习" title="暂停学习" onClick={() => leave(true)}>
          <X />
        </button>
        <h3>{s.title}</h3>
        <Sound />
      </div>
      <div className="line stepCount">
        <Progress value={s.index + (result ? 1 : 0)} total={s.steps.length} />
        <small>
          {s.index + 1} / {s.steps.length}
        </small>
      </div>
      <section className="panel exercise" key={s.index}>
        {result ? (
          <>
            <Feedback result={result} card={card} retry={q.retry} />
            {proceed}
          </>
        ) : q.type === 'intro' ? (
          <>
            <h2>认识这 {q.chars.length} 个假名</h2>
            <p className="muted">点一下听发音，跟着读一读。</p>
            <div className="choiceRow intro">
              {q.chars.map((c) => (
                <button key={c} onClick={() => playSound(c)}>
                  <strong lang="ja">{c}</strong>
                  {kanaByChar.get(c).r}
                  <Volume2 size={20} />
                </button>
              ))}
            </div>
            {proceed}
          </>
        ) : q.type === 'study' ? (
          <>
            <small>{s.lesson ? '今日新词' : '认识单词'}</small>
            <CardDetail card={card} />
            {s.lesson > 0 && (
              <div className="line syllables">
                {[...card.reading].map((c, i) => (
                  <button key={i} onClick={() => playSound(c)}>
                    {c}
                    <Volume2 size={15} />
                  </button>
                ))}
              </div>
            )}
            {proceed}
          </>
        ) : reveal ? (
          <>
            <h2>这一轮的答案</h2>
            <p className="muted">看一看哪些词还要再练。</p>
            <Results answers={s.answers} />
            {proceed}
          </>
        ) : spelling ? (
          <>
            <h2>{spellTitle}</h2>
            {transfer && silent ? (
              <>
                <p className="muted">这是一道听辨题，可以开启声音或稍后补听。</p>
                <button className="secondary full" onClick={() => submit('', true)}>
                  稍后补听
                </button>
              </>
            ) : (
              <>
                {transfer ? listen : <div className="meaning">{card.meaning}</div>}
                {card?.ambiguous && (
                  <p className="muted">
                    词形提示　{card.word}　{card.pos} {card.note}
                  </p>
                )}
                {s.hint && <div className="hint">提示　{q.answer}</div>}
                <button
                  className="slots"
                  title="撤销最后一个假名"
                  aria-label={'已拼写 ' + s.text}
                  onClick={() =>
                    edit((d, r) => {
                      r.text = r.text.slice(0, -1)
                    })
                  }
                >
                  {[...q.answer].map((_, i) => (
                    <span lang="ja" key={i} className={i === s.text.length ? 'cursor' : ''}>
                      {s.text[i] || '　'}
                    </span>
                  ))}
                </button>
                <div className="tiles">
                  {q.tiles.map((c) => (
                    <button
                      key={c}
                      lang="ja"
                      disabled={s.text.length >= q.answer.length}
                      onClick={() =>
                        edit((d, r) => {
                          if (r.text.length < q.answer.length) r.text += c
                        })
                      }
                    >
                      {c}
                    </button>
                  ))}
                  <button
                    aria-label="撤销"
                    disabled={!s.text}
                    onClick={() =>
                      edit((d, r) => {
                        r.text = r.text.slice(0, -1)
                      })
                    }
                  >
                    <Delete size={23} />
                  </button>
                </div>
                <div className="row helpers">
                  {!transfer && (
                    <button onClick={hint} disabled={s.hint}>
                      <Lightbulb size={17} />
                      看提示
                    </button>
                  )}
                  <button onClick={() => submit('')}>想不起来</button>
                </div>
                <button
                  className="primary full"
                  disabled={s.text.length !== q.answer.length}
                  onClick={() => submit(s.text)}
                >
                  提交答案
                </button>
              </>
            )}
          </>
        ) : (
          <>
            {q.type === 'hearWord' && !silent ? (
              <>
                <h2>听单词，注意最后一个音</h2>
                {listen}
              </>
            ) : q.type === 'label' || q.type === 'hearWord' ? (
              <>
                <h2>
                  {s.lesson === 1
                    ? '早上下雨了，哪张标签写着“伞”？'
                    : s.lesson === 4
                      ? '在路牌上找出「' + card.meaning + '」'
                      : s.lesson === 6
                        ? '哪张菜单标签写着「' + card.meaning + '」？'
                        : '选出「' + card.meaning + '」的标签'}
                </h2>
                <Art id={illustrations[card.key]} size={140} />
              </>
            ) : q.type === 'recognize' ? (
              <>
                <h2>选出假名的读音</h2>
                <div className="largeKana" lang="ja">
                  {q.answer}
                </div>
              </>
            ) : silent ? (
              <>
                <h2>选出对应的假名</h2>
                <div className="largeKana">{kanaByChar.get(q.answer).r}</div>
                <small>文字练习，稍后可以补听</small>
              </>
            ) : (
              <>
                <h2>听一听，选出对应的假名</h2>
                {listen}
                <small>点击播放，可反复听</small>
              </>
            )}
            <div className="choiceRow">
              {q.options.map((c) => (
                <button key={c} lang="ja" onClick={() => submit(c)}>
                  {q.type === 'recognize' ? kanaByChar.get(c).r : c}
                </button>
              ))}
            </div>
            <button className="link" onClick={() => submit('')}>
              想不起来
            </button>
          </>
        )}
      </section>
      <button className="saveExit" onClick={() => go('home')}>
        暂停并返回首页
      </button>
      {leaving && (
        <Modal title="休息一下？" close={() => leave(false)}>
          <p className="muted">学习进度会保存在这个浏览器。回到首页后可以继续本题。</p>
          <button className="primary full" onClick={() => go('home')}>
            暂停并返回首页
          </button>
          <button
            className="saveExit"
            onClick={() => {
              change((d) => {
                d.runs.shift()
              })
              go('home', true)
            }}
          >
            结束本轮，保留已答记录
          </button>
        </Modal>
      )}
    </div>
  )
}
function Feedback({ result: r, card, retry }) {
  const kana = kanaByChar.get(r.expected)
  const message = r.skip
    ? '已加入待补听'
    : r.hinted
      ? '使用了提示'
      : r.correct
        ? retry
          ? '这次拼对了！'
          : '答对了！'
        : '再记一下'
  return (
    <div className="feedback">
      <h2 className={r.ok ? 'green' : 'coral'}>
        {r.ok ? <CheckCircle2 /> : <AlertCircle />}
        {message}
      </h2>
      {!r.correct && r.chosen && <p className="muted">你的选择　{r.chosen}</p>}
      {r.expected === 'かさ' && r.chosen === 'あさ' && (
        <p>「あさ」是早晨。两个词都以「さ」结尾，伞的开头是「か」。</p>
      )}
      {card ? (
        <CardDetail card={card} />
      ) : (
        !r.skip && (
          <>
            <div className="wordhero">
              <strong lang="ja">{r.expected}</strong>
              <Play text={r.expected} />
            </div>
            <div className="meaning">{kana?.r || '脚'}</div>
          </>
        )
      )}
      {r.type === 'spell' && !retry && !r.ok && <p className="muted">这轮稍后再拼一次。</p>}
    </div>
  )
}
function Results({ answers }) {
  const { cards, p } = useApp()
  return (
    <div className="results">
      {answers.map((r, i) => {
        const c = cards.get(r.key)
        return (
          <div key={i} className="answerRow">
            <span className={r.ok ? 'green' : 'coral'}>
              {r.skip ? '待补听' : r.hinted ? '看提示' : r.ok ? '答对' : '再练'}
            </span>
            <div className="grow">
              <b lang="ja">{r.expected}</b>　
              {c?.meaning || kanaByChar.get(r.expected)?.r || (r.type === 'transfer' ? '脚' : '')}
              {!r.correct && r.chosen && <small>你的答案　{r.chosen}</small>}
              {r.silent && <small>听辨未练</small>}
              {c && p.records[r.key] && <small>复习日　{shortDate(p.records[r.key].due)}</small>}
            </div>
            <Play text={r.expected} url={c?.audio_url} />
          </div>
        )
      })}
    </div>
  )
}
export function Summary() {
  const { p, go, upcoming, course, due, review, begin } = useApp()
  const entry = p.history[0]
  const cardsOnly = entry.answers.filter((r) => r.type === 'spell')
  const list = cardsOnly.length ? cardsOnly : entry.answers.filter((r) => !r.skip)
  const listen = entry.answers.filter((r) => r.silent)
  const follow = p.runs[0]
  return (
    <section className="panel exercise summary">
      <Art id={7} size={100} />
      <h1>这一轮完成啦！</h1>
      <p className="muted">
        {entry.title}　·　{shortDate(entry.day)}
      </p>
      <div className="metricRow">
        <span>
          {cardsOnly.length ? '独立拼对' : '首答正确'}
          <b>
            {list.filter((r) => r.ok).length} / {list.length}
          </b>
        </span>
        <span>
          使用提示<b>{list.filter((r) => r.hinted).length}</b>
        </span>
        <span>
          待补听<b>{listen.length}</b>
        </span>
      </div>
      <Results answers={entry.answers} />
      {due.length > 0 && <p>还有 {due.length} 个到期词</p>}
      <button
        className="primary full"
        onClick={() =>
          follow
            ? begin(follow)
            : due.length
              ? review()
              : entry.lesson && upcoming
                ? course(upcoming)
                : go(entry.mode === 'kana' ? 'kana' : entry.mode === 'learn' ? 'vocab' : 'home')
        }
      >
        {follow
          ? '继续上次练习'
          : due.length
            ? '继续复习'
            : entry.lesson && upcoming
              ? '下一课'
              : entry.mode === 'kana'
                ? '返回五十音'
                : entry.mode === 'learn'
                  ? '返回词书'
                  : '回到首页'}
        <ArrowRight size={18} />
      </button>
      <button className="saveExit" onClick={() => go('home')}>
        今天先学到这里
      </button>
    </section>
  )
}
