import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { ChevronL, ChevronR, Play, Plus, Check, ChevronD, Sparkle, Star } from './Icons.jsx'
import { useOpenTitle, useQuickPlay } from '../lib/nav.js'
import { useStore, toggleList } from '../lib/store.js'
import { matchScore, typeLabel } from '../lib/util.js'

// ---------- Aperçu au survol (un seul à la fois) ----------
let preview = null
const pl = new Set()
const setPreview = p => {
  preview = p
  pl.forEach(l => l())
}
const usePreview = () => useSyncExternalStore(l => (pl.add(l), () => pl.delete(l)), () => preview)
const canHover = () => window.matchMedia('(hover: hover) and (pointer: fine)').matches

export function PreviewHost() {
  const p = usePreview()
  const openTitle = useOpenTitle()
  const quickPlay = useQuickPlay()
  const history = useStore(s => s.history)
  const list = useStore(s => s.list)

  useEffect(() => {
    if (!p) return
    const close = () => setPreview(null)
    window.addEventListener('scroll', close, { passive: true, capture: true })
    window.addEventListener('resize', close)
    return () => {
      window.removeEventListener('scroll', close, { capture: true })
      window.removeEventListener('resize', close)
    }
  }, [p])

  return createPortal(
    <AnimatePresence>
      {p && (() => {
        const { item, rect } = p
        const w = Math.max(rect.width * 1.45, 320)
        const mediaH = (w * 9) / 16
        let left = rect.left + rect.width / 2 - w / 2
        left = Math.max(12, Math.min(window.innerWidth - w - 12, left))
        let top = rect.top + rect.height / 2 - mediaH / 2 - 10
        top = Math.max(76, top)
        const originX = ((rect.left + rect.width / 2 - left) / w) * 100
        const inMyList = list.some(x => x.key === item.key || (item.imdb && x.imdb === item.imdb))
        const entry = item.imdb ? history[`${item.type}:${item.imdb}`] : null
        const match = matchScore(item, history)
        return (
          <motion.div
            key={item.key}
            className="preview"
            style={{ left, top, width: w, transformOrigin: `${originX}% 30%` }}
            initial={{ opacity: 0, scale: rect.width / w }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: (rect.width / w) * 1.02, transition: { duration: 0.18 } }}
            transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
            onMouseLeave={() => setPreview(null)}
          >
            <div className="preview-media" onClick={() => (setPreview(null), openTitle(item))} style={{ cursor: 'pointer' }}>
              <img src={item.backdrop || item.poster} alt="" />
              {item.logo && <img className="card-logo" src={item.logo} alt="" />}
            </div>
            <div className="preview-body">
              <div className="preview-actions">
                <button className="icon-btn solid" onClick={() => (setPreview(null), quickPlay(item))} aria-label="Lecture">
                  <Play />
                </button>
                <button className={'icon-btn' + (inMyList ? ' on' : '')} onClick={() => toggleList(item)} aria-label="Ma liste">
                  {inMyList ? <Check /> : <Plus />}
                </button>
                <span className="spacer" />
                <button className="icon-btn" onClick={() => (setPreview(null), openTitle(item))} aria-label="Plus d'infos">
                  <ChevronD />
                </button>
              </div>
              <h4 className="preview-title">{item.title}</h4>
              <div className="preview-meta">
                {match && <span className="match">{match}% pour toi</span>}
                <span className="pill">{typeLabel(item.type)}</span>
                {item.year && <span>{item.year}</span>}
                {item.vote ? <span>★ {item.vote}</span> : null}
                {entry?.rating ? (
                  <span style={{ color: 'var(--accent)', display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                    <Star width="13" height="13" /> {entry.rating}/5
                  </span>
                ) : null}
              </div>
              {item.genres?.length > 0 && (
                <div className="preview-genres">
                  {item.genres.slice(0, 3).map(g => (
                    <span key={g}>{g}</span>
                  ))}
                </div>
              )}
              {item.reason && (
                <div className="preview-reason">
                  <Sparkle /> {item.reason}
                </div>
              )}
            </div>
          </motion.div>
        )
      })()}
    </AnimatePresence>,
    document.body
  )
}

// ---------- Cartes ----------
function useHover(item) {
  const timer = useRef(null)
  return {
    onMouseEnter: e => {
      if (!canHover()) return
      const el = e.currentTarget
      clearTimeout(timer.current)
      timer.current = setTimeout(() => setPreview({ item, rect: el.getBoundingClientRect() }), 480)
    },
    onMouseLeave: () => clearTimeout(timer.current)
  }
}

export function Card({ item, variant = 'backdrop', progress, badge, episode, onClick }) {
  const openTitle = useOpenTitle()
  const hover = useHover(item)
  const [loaded, setLoaded] = useState(false)
  const poster = variant === 'poster'
  const src = poster ? item.poster || item.backdrop : item.backdrop || item.poster
  return (
    <div
      className={'card' + (poster ? ' poster' : '') + (progress != null ? ' continue' : '') + (loaded ? '' : ' skeleton')}
      onClick={() => (onClick ? onClick(item) : openTitle(item))}
      {...hover}
      role="button"
      tabIndex={0}
      onKeyDown={e => e.key === 'Enter' && (onClick ? onClick(item) : openTitle(item))}
      aria-label={item.title}
    >
      {src && <img src={src} alt="" loading="lazy" onLoad={() => setLoaded(true)} style={{ opacity: loaded ? 1 : 0 }} />}
      {badge && <span className={'card-badge' + (badge.gold ? ' gold' : '')}>{badge.text}</span>}
      {!poster &&
        (item.logo ? (
          <img className="card-logo" src={item.logo} alt="" loading="lazy" onError={e => (e.currentTarget.style.display = 'none')} />
        ) : (
          <div className={'card-label' + (episode ? ' with-ep' : '')}>{item.title}</div>
        ))}
      {episode && <div className="card-ep">{episode}</div>}
      {progress != null && (
        <div className="progress">
          <span style={{ width: `${Math.max(3, Math.min(100, progress * 100))}%` }} />
        </div>
      )}
    </div>
  )
}

function Top10({ item, rank }) {
  const openTitle = useOpenTitle()
  const hover = useHover(item)
  return (
    <div className="top10" onClick={() => openTitle(item)} {...hover}>
      <span className="top10-num">{rank}</span>
      <div className="card poster">{item.poster && <img src={item.poster} alt={item.title} loading="lazy" />}</div>
    </div>
  )
}

// ---------- Rangée ----------
export default function Row({ title, sub, load, items: given, variant = 'backdrop', action, render, minItems = 1 }) {
  const ref = useRef(null)
  const track = useRef(null)
  const [items, setItems] = useState(given || null)
  const [visible, setVisible] = useState(!!given)
  const [edges, setEdges] = useState({ l: false, r: true })

  useEffect(() => {
    if (given) setItems(given)
  }, [given])

  useEffect(() => {
    if (given || visible) return
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setVisible(true), { rootMargin: '600px 0px' })
    io.observe(ref.current)
    return () => io.disconnect()
  }, [given, visible])

  useEffect(() => {
    if (!visible || given || !load) return
    let alive = true
    load()
      .then(list => alive && setItems(list || []))
      .catch(() => alive && setItems([]))
    return () => {
      alive = false
    }
  }, [visible, load, given])

  const updateEdges = () => {
    const el = track.current
    if (!el) return
    setEdges({ l: el.scrollLeft > 10, r: el.scrollLeft + el.clientWidth < el.scrollWidth - 10 })
  }
  useEffect(updateEdges, [items])

  const scroll = dir => {
    const el = track.current
    el.scrollBy({ left: dir * el.clientWidth * 0.86, behavior: 'smooth' })
  }

  if (items && items.length < minItems) return <div ref={ref} />

  return (
    <section className="row" ref={ref}>
      <div className="row-head">
        <h2 className="row-title">{title}</h2>
        {sub && <span className="row-sub">{sub}</span>}
        {action}
      </div>
      <div className="row-track-wrap">
        <button className="row-arrow left" hidden={!edges.l} onClick={() => scroll(-1)} aria-label="Précédent">
          <ChevronL />
        </button>
        <div className="row-track no-scrollbar" ref={track} onScroll={updateEdges}>
          {!items
            ? Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className={'card skeleton' + (variant === 'poster' || variant === 'top10' ? ' poster' : '')} />
              ))
            : items.map((it, i) =>
                render ? (
                  render(it, i)
                ) : variant === 'top10' ? (
                  <Top10 key={it.key} item={it} rank={i + 1} />
                ) : (
                  <Card key={it.key + i} item={it} variant={variant} />
                )
              )}
        </div>
        <button className="row-arrow right" hidden={!edges.r} onClick={() => scroll(1)} aria-label="Suivant">
          <ChevronR />
        </button>
      </div>
    </section>
  )
}
