import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Play, Info, Volume, Mute } from './Icons.jsx'
import Trailer, { canAutoplayTrailers } from './Trailer.jsx'
import { getDetails } from '../lib/meta.js'
import { useOpenTitle, useQuickPlay } from '../lib/nav.js'
import { useStore } from '../lib/store.js'
import { fmtRuntime, matchScore, typeLabel } from '../lib/util.js'

const ROTATE = 9000

export default function Hero({ load, kicker = 'À la une' }) {
  const [items, setItems] = useState(null)
  const [index, setIndex] = useState(0)
  const [details, setDetails] = useState({})
  const [trailerOn, setTrailerOn] = useState(false)
  const [muted, setMuted] = useState(true)
  const [paused, setPaused] = useState(false)
  const trailerRef = useRef(null)
  const openTitle = useOpenTitle()
  const quickPlay = useQuickPlay()
  const history = useStore(s => s.history)

  useEffect(() => {
    let alive = true
    load()
      .then(list => alive && setItems(list.filter(i => i.backdrop).slice(0, 6)))
      .catch(() => alive && setItems([]))
    return () => {
      alive = false
    }
  }, [load])

  const item = items?.[index]

  // Enrichit l'élément courant (logo, bande-annonce, durée)
  useEffect(() => {
    if (!item || details[item.key]) return
    getDetails(item.type, item.imdb || item.id)
      .then(d => setDetails(x => ({ ...x, [item.key]: d })))
      .catch(() => setDetails(x => ({ ...x, [item.key]: {} })))
  }, [item, details])

  const d = item ? details[item.key] : null
  const full = item ? { ...item, ...(d || {}), key: item.key, backdrop: d?.backdropHd || item.backdropHd || item.backdrop } : null

  // Bande-annonce après un court délai (desktop uniquement)
  useEffect(() => {
    setTrailerOn(false)
    if (!d?.trailer || !canAutoplayTrailers()) return
    const t = setTimeout(() => setTrailerOn(true), 2600)
    return () => clearTimeout(t)
  }, [d?.trailer, index])

  // Rotation (plus lente quand une bande-annonce tourne)
  useEffect(() => {
    if (!items || items.length < 2 || paused) return
    const t = setTimeout(() => setIndex(i => (i + 1) % items.length), trailerOn ? 32000 : ROTATE)
    return () => clearTimeout(t)
  }, [items, index, trailerOn, paused])

  useEffect(() => {
    const vis = () => setPaused(document.hidden)
    document.addEventListener('visibilitychange', vis)
    return () => document.removeEventListener('visibilitychange', vis)
  }, [])

  if (!items) return <section className="hero skeleton" />
  if (!full) return <section className="hero" style={{ height: 160, minHeight: 0 }} />

  const match = matchScore(full, history)
  const runtime = fmtRuntime(full.runtime)

  return (
    <section className="hero" onMouseEnter={() => setPaused(false)}>
      <AnimatePresence mode="sync">
        <motion.div
          key={full.key}
          className="hero-media"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1] }}
        >
          <img className="kenburns" src={full.backdrop} alt="" />
          {trailerOn && d?.trailer && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 1.2, delay: 0.8 }} style={{ position: 'absolute', inset: 0 }}>
              <Trailer ref={trailerRef} id={d.trailer} />
            </motion.div>
          )}
        </motion.div>
      </AnimatePresence>
      <div className="hero-shade" />

      <AnimatePresence mode="wait">
        <motion.div
          key={full.key}
          className="hero-content"
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
        >
          <div className="hero-kicker">{kicker}</div>
          {full.logo ? (
            <img className="hero-logo" src={full.logo} alt={full.title} />
          ) : (
            <h1 className="hero-title">{full.title}</h1>
          )}
          <div className="hero-meta">
            {match && <span className="match">{match}% pour toi</span>}
            {full.year && <span>{full.year}</span>}
            <span className="pill">{typeLabel(full.type)}</span>
            {runtime && full.type === 'movie' && <span>{runtime}</span>}
            {full.seasons?.length > 0 && <span>{full.seasons.length} saison{full.seasons.length > 1 ? 's' : ''}</span>}
            {full.vote && <span>★ {full.vote}</span>}
          </div>
          <p className="hero-overview">{full.overview}</p>
          <div className="hero-actions">
            <button className="btn btn-primary" onClick={() => quickPlay(full)}>
              <Play /> Lecture
            </button>
            <button className="btn btn-ghost" onClick={() => openTitle(full)}>
              <Info /> Plus d'infos
            </button>
          </div>
        </motion.div>
      </AnimatePresence>

      {trailerOn && (
        <button
          className="icon-btn mute-btn"
          style={{ position: 'absolute', right: 'var(--pad)', bottom: 'clamp(150px, 24vh, 270px)', zIndex: 4 }}
          onClick={() => {
            muted ? trailerRef.current?.unmute() : trailerRef.current?.mute()
            setMuted(!muted)
          }}
          aria-label={muted ? 'Activer le son' : 'Couper le son'}
        >
          {muted ? <Mute /> : <Volume />}
        </button>
      )}

      {items.length > 1 && (
        <div className="hero-dots">
          {items.map((it, i) => (
            <button
              key={it.key}
              className={'hero-dot' + (i === index ? ' active' : '')}
              style={{ '--dur': (trailerOn ? 32000 : ROTATE) + 'ms' }}
              onClick={() => setIndex(i)}
              aria-label={`Titre ${i + 1}`}
            >
              <span key={i === index ? index + (trailerOn ? 't' : '') : 'x'} style={paused ? { animationPlayState: 'paused' } : undefined} />
            </button>
          ))}
        </div>
      )}
    </section>
  )
}
