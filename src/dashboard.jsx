import React, { useState } from 'react'
import {
  ArrowRight,
  CalendarDays,
  Check,
  ChevronRight,
  Clock3,
  Flag,
  Gamepad2,
  Layers,
  Play,
  Upload,
  Volume2,
} from 'lucide-react'
import { Art, BookSummary, Empty, Lookup, Modal, PageTitle, useApp } from './ui'
import { lessons, kanaRun, reviewRun, shortDate, shuffle, plusDays } from './learning'
import { tables, groups, kanaByChar } from './kana'

export function Home() {
  const { p, go, begin, course, learn, book, review, upcoming: l, due, today, setModal } = useApp()
  const run = p.runs[0]
  const finished = !run && !due.length && !l
  const title = run?.title || (due.length ? '温习学过的词' : l?.title || '完成七课啦！')
  const action = () => (run ? begin(run) : due.length ? review() : l ? course(l) : go('vocab'))
  const date = new Date(today + 'T12:00:00')
  const week = (date.getDay() + 6) % 7
  const learned = Object.values(p.records).filter((r) => r.learned === today).length
  return (
    <>
      <section className="hero">
        <div className="heroContent">
          <div className="eyebrow">
            <Flag size={16} fill="currentColor" />
            {run
              ? '继续上次练习'
              : due.length
                ? '今日复习'
                : finished
                  ? '入门课程已完成'
                  : '入门课程　/　第 ' + l.number + ' 课'}
          </div>
          <h1>{title}</h1>
          <div className="heroMeta">
            {run ? (
              <span>
                已完成 {run.index} / {run.steps.length} 步
              </span>
            ) : due.length ? (
              <span>{due.length} 个词待复习，每轮最多 6 个</span>
            ) : finished ? (
              <span>挑一本喜欢的词书，继续积累单词吧</span>
            ) : (
              <>
                <span>
                  {l.chars.length
                    ? l.chars.length + ' 个假名'
                    : l.number === 7
                      ? '综合练习'
                      : '熟字新词'}
                </span>
                <i />
                <span>{l.number === 7 ? 6 : 2} 个单词</span>
                <i />
                <span>
                  <Clock3 size={16} />约 3 分钟
                </span>
              </>
            )}
          </div>
          <button className="primary cta" onClick={action}>
            {run
              ? '继续学习'
              : due.length
                ? '开始复习'
                : finished
                  ? '去背单词'
                  : l.number === 1
                    ? '开始第一课'
                    : '开始学习'}
            <ArrowRight size={20} />
          </button>
        </div>
      </section>
      <div className="homeGrid">
        <section className="panel courseList">
          <div className="row sectionTitle">
            <h2>入门课程</h2>
            <div className="pathProgress">
              已完成 <b>{p.lessons.length}</b> / 7 课
              <div>
                {lessons.map((x) => (
                  <i key={x.number} className={p.lessons.includes(x.number) ? 'filled' : ''} />
                ))}
              </div>
            </div>
          </div>
          {lessons.map((x, i) => {
            const done = p.lessons.includes(x.number)
            const paused = p.runs.some((s) => s.id === 'lesson-' + x.number)
            const current = paused || x === l
            return (
              <button
                key={i}
                className={'lesson ' + (current ? 'current' : '')}
                onClick={() => course(x)}
              >
                <span className={'lessonNo ' + (done ? 'done' : '')}>
                  {done ? <Check size={16} /> : String(i + 1).padStart(2, '0')}
                </span>
                <Art id={i} size={56} />
                <span className="lessonTitle">
                  <b>{x.title}</b>
                  <small lang="ja">
                    {x.chars.length ? x.chars.join('　') : i === 5 ? 'すし　すいか' : '组合练习与听辨'}
                  </small>
                </span>
                <span className="lessonMeta">
                  {i === 6
                    ? '综合复习'
                    : (x.chars.length ? x.chars.length + ' 假名　·　' : '') + '2 单词'}
                </span>
                {current ? (
                  <span className="startCircle">
                    <Play fill="currentColor" size={16} />
                  </span>
                ) : (
                  <ChevronRight className="chev" size={20} />
                )}
              </button>
            )
          })}
        </section>
        <aside className="stack">
          <section className="panel overview">
            <div className="row">
              <h2>今日概览</h2>
              <button className="date" onClick={() => setModal('stats')}>
                <CalendarDays size={16} />
                {shortDate(today)}
              </button>
            </div>
            <div className="metrics">
              <button onClick={() => go('vocab')}>
                <b>{learned}</b>新学单词
              </button>
              <button onClick={() => go('review')}>
                <b>{due.length}</b>待复习
              </button>
              <button onClick={() => setModal('stats')}>
                <b>{Math.ceil((p.dayLog[today]?.seconds || 0) / 60)}</b>学习时长（分）
              </button>
            </div>
            <button className="week" onClick={() => setModal('stats')} aria-label="查看本周学习记录">
              {[...'一二三四五六日'].map((w, i) => {
                const d = plusDays(today, i - week)
                return (
                  <span
                    key={w}
                    className={(i === week ? 'today ' : '') + (p.dayLog[d]?.answers ? 'visited' : '')}
                  >
                    {w}
                    <b>{p.dayLog[d]?.answers ? <Check size={15} /> : Number(d.slice(-2))}</b>
                  </span>
                )
              })}
            </button>
          </section>
          <section className="panel mybook">
            <div className="row">
              <h2>我的词书</h2>
              <button className="more" onClick={() => go('books')}>
                全部词书 <ChevronRight size={16} />
              </button>
            </div>
            <button className="asBook" onClick={() => go('vocab')}>
              <BookSummary compact book={book} />
            </button>
            <div className="two">
              <button className="soft" onClick={() => learn()}>
                <Layers size={18} />
                背单词
              </button>
              <button className="secondary" onClick={() => setModal('import')}>
                <Upload size={17} />
                导入词书
              </button>
            </div>
          </section>
          <button className="panel kanaLink kanjiLink row" onClick={() => go('kanji')}>
            <span>
              <Gamepad2 size={26} />
            </span>
            <div className="grow">
              <h3>汉字挑战</h3>
              <small>看汉字，打罗马音</small>
            </div>
            <ChevronRight size={20} />
          </button>
          <button className="panel kanaLink row" onClick={() => go('kana')}>
            <span lang="ja">あ</span>
            <div className="grow">
              <h3>五十音图</h3>
              <small>点读假名，练习听辨</small>
            </div>
            <ChevronRight size={20} />
          </button>
        </aside>
      </div>
      <p className="footerNote">进度保存在当前浏览器，收藏网址方便下次继续。</p>
    </>
  )
}

export function Kana() {
  const { p, change, playSound, begin } = useApp()
  const [type, setType] = useState('h')
  const [group, setGroup] = useState(0)
  const [active, setActive] = useState(null)
  const [choice, setChoice] = useState(false)
  const [selected, setSelected] = useState([])
  const rows = tables[group],
    all = rows.flat().filter(Boolean)
  const chars = all.map((k) => k[type])
  const done = chars.filter((c) => p.seen[c]).length
  const current = active && chars.includes(active) ? active : chars[0]
  const card = kanaByChar.get(current)
  const open = () => {
    setChoice(true)
    setSelected([])
  }
  const paused = p.runs.find((s) => s.id === 'kana')
  function pick(c) {
    setActive(c)
    change((d) => {
      d.seen[c] = true
    })
    if (!p.muted) playSound(c)
  }
  const pool = selected.length
    ? selected.flatMap((n) => rows[n].filter(Boolean).map((k) => k[type]))
    : chars
  const label = type === 'h' ? '平假名' : '片假名'
  function drill(style) {
    begin(kanaRun(pool, style, label + ' · ' + groups[group]))
    setChoice(false)
  }
  return (
    <>
      <PageTitle title="五十音图">
        <button className="primary" onClick={() => (paused ? begin(paused) : open())}>
          {paused ? '继续练习' : '假名练习'}
          <ArrowRight size={18} />
        </button>
      </PageTitle>
      <div className="kanaGrid">
        <section className="panel chart">
          <div className="row chartBar">
            <div className="segmented">
              {['h', 'k'].map((v, i) => (
                <button key={v} className={v === type ? 'active' : ''} onClick={() => setType(v)}>
                  {['平假名', '片假名'][i]}
                </button>
              ))}
            </div>
            <small>
              已学 {done} / {all.length}
            </small>
          </div>
          <div className="switches">
            {groups.map((v, i) => (
              <button key={v} className={i === group ? 'active' : ''} onClick={() => setGroup(i)}>
                {v}
              </button>
            ))}
          </div>
          <div className={'kanaRows ' + (group === 2 ? 'combo' : '')}>
            {rows.flatMap((row, n) =>
              row.map((k, i) =>
                k ? (
                  <button
                    key={k.h}
                    onClick={() => pick(k[type])}
                    className={(p.seen[k[type]] ? 'seen ' : '') + (current === k[type] ? 'focus' : '')}
                  >
                    <b lang="ja">{k[type]}</b>
                    <small>{k.r}</small>
                  </button>
                ) : (
                  <div key={n + '-' + i} />
                ),
              ),
            )}
          </div>
        </section>
        <section className="panel kanaDetail">
          <small>
            {label}　·　{groups[group]}
          </small>
          <strong lang="ja">{current}</strong>
          <h2>{card.r}</h2>
          <div className="muted">
            {type === 'h' ? '片假名' : '平假名'}　<span lang="ja">{card[type === 'h' ? 'k' : 'h']}</span>
          </div>
          <button
            className="soft"
            onClick={() => {
              change((d) => {
                d.seen[current] = true
              })
              playSound(current)
            }}
          >
            <Volume2 size={20} />
            听发音
          </button>
          <p className="small muted">点选假名即可学习。标有小圆点的假名已经学过。</p>
        </section>
      </div>
      {choice && (
        <Modal title="假名练习" close={() => setChoice(false)}>
          <p>
            {label} · {groups[group]}　已选 {pool.length} 个假名
          </p>
          <div className="filters">
            <button className={!selected.length ? 'active' : ''} onClick={() => setSelected([])}>
              全部
            </button>
            {rows.map((r, i) => (
              <button
                key={i}
                className={selected.includes(i) ? 'active' : ''}
                onClick={() =>
                  setSelected(selected.includes(i) ? selected.filter((n) => n !== i) : [...selected, i])
                }
              >
                {r[0][type]} 行
              </button>
            ))}
          </div>
          <p className="muted">每轮最多 10 题，请至少选择 3 个假名。静音时可看罗马字辨认假名。</p>
          <div className="two">
            <button className="secondary" disabled={pool.length < 3} onClick={() => drill('recognize')}>
              看假名选读音
            </button>
            <button disabled={pool.length < 3} className="primary" onClick={() => drill('listen')}>
              {p.muted ? '看音选字' : '听音选假名'}
            </button>
          </div>
        </Modal>
      )}
    </>
  )
}

export function Review() {
  const { p, cards, due, begin, go, review, change, playSound } = useApp()
  const [kind, setKind] = useState(0),
    [selected, select] = useState()
  const paused = p.runs.find((s) => s.id === 'review')
  const all = Object.keys(p.records).sort((a, b) => p.records[a].due.localeCompare(p.records[b].due))
  const wrong = all.filter((k) => p.records[k].wrong)
  const [limit, setLimit] = useState(50)
  const keys = [due, wrong, all][kind] || []
  const practice = (ids) => begin(reviewRun(shuffle(ids), cards, true))
  return (
    <>
      <PageTitle title="复习">
        <button className="soft" onClick={() => go('kanji')}>
          <Gamepad2 size={19} />
          汉字挑战
        </button>
      </PageTitle>
      <section className="panel reviewHead">
        <Art id={15} size={100} />
        <div className="grow">
          <h2>
            {paused
              ? '继续上次复习'
              : due.length
                ? `今天有 ${due.length} 个词待复习`
                : all.length
                  ? '今天的复习已完成'
                  : '暂无到期词'}
          </h2>
          <p className="muted">
            {paused || due.length
              ? '每轮最多 6 个词，全部提交后一起揭晓答案。'
              : all.length
                ? '下次复习在 ' + shortDate(p.records[all[0]].due) + '，自由练习不会改变计划。'
                : '学完一个新词，明天就可以回来复习。'}
          </p>
        </div>
        {paused || due.length > 0 ? (
          <button className="primary" onClick={review}>
            {paused ? '继续复习' : '开始复习'}
            <ArrowRight size={18} />
          </button>
        ) : all.length ? (
          <button className="primary" onClick={() => practice(all)}>
            自由练习
          </button>
        ) : (
          <button className="primary" onClick={() => go('vocab')}>
            去背单词
          </button>
        )}
      </section>
      <section className="panel sectionPad">
        <div className="switches scroll">
          {['到期复习', '错词', '已学单词', '待补听'].map((label, i) => (
            <button
              key={i}
              onClick={() => {
                setKind(i)
                setLimit(50)
              }}
              className={kind === i ? 'active' : ''}
            >
              {label} {[due, wrong, all, p.listening][i].length}
            </button>
          ))}
        </div>
        {kind === 3 ? (
          p.listening.length ? (
            <div className="filters">
              {p.listening.map((c) => (
                <button
                  key={c}
                  onClick={() =>
                    playSound(c, null, () =>
                      change((d) => {
                        d.listening = d.listening.filter((x) => x !== c)
                      }),
                    )
                  }
                >
                  <Volume2 size={17} />
                  {c}
                </button>
              ))}
            </div>
          ) : (
            <Empty title="没有待补听的内容" art={7} />
          )
        ) : keys.length ? (
          <>
            <div className="row">
              <p className="muted small">查看到期词的详情会记为使用提示。</p>
              {kind !== 0 && (
                <button className="link" onClick={() => practice(keys)}>
                  练习这一组
                </button>
              )}
            </div>
            {keys.slice(0, limit).map((k) => (
              <button key={k} className="wordRow" onClick={() => select(cards.get(k))}>
                <b>{cards.get(k).meaning}</b>
                <span>{due.includes(k) ? '待复习' : shortDate(p.records[k].due)}</span>
                <ChevronRight size={17} />
              </button>
            ))}
            {keys.length > limit && (
              <button className="soft full" onClick={() => setLimit(limit + 50)}>
                加载更多
              </button>
            )}
          </>
        ) : (
          <Empty
            art={7}
            title={kind === 1 ? '还没有错词' : kind === 0 ? '今天没有待复习的单词' : '还没有已学单词'}
          />
        )}
      </section>
      {selected && <Lookup card={selected} close={() => select(null)} />}
    </>
  )
}
