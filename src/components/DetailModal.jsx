import { useEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Close, Play, Plus, Check, Star, Volume, Mute, Sparkle } from './Icons.jsx'
import Trailer, { canAutoplayTrailers } from './Trailer.jsx'
import { getDetails, getSeason } from '../lib/meta.js'
import { useStore, toggleList, upsertEntry, removeEntry } from '../lib/store.js'
import { openPicker, openRating, toast } from '../lib/ui.js'
import { useOpenTitle } from '../lib/nav.js'
import { fmtRuntime, fmtTime, matchScore, typeLabel } from '../lib/util.js'

const STATUS_LABEL = { fin: 'Terminé', enc: 'En cours', abd: 'Abandonné' }
const HOOK_LABEL = { fort: 'Accroché à fond', moyen: 'Moyennement accroché', non: 'Pas accroché' }

export default function DetailModal({ asPage }) {
  const { type, id: rawId } = useParams()
  const id = decodeURIComponent(rawId)
  const location = useLocation()
  const navigate = useNavigate()
  const openTitle = useOpenTitle()
  const seed = location.state?.preview
  const [item, setItem] = useState(seed && (seed.imdb === id || seed.id === id) ? seed : null)
  const [error, setError] = useState(null)
  const [season, setSeason] = useState(null)
  const [episodes, setEpisodes] = useState(null)
  const [trailerOn, setTrailerOn] = useState(false)
  const [muted, setMuted] = useState(true)
  const trailerRef = useRef(null)
  const rootRef = useRef(null)
  const history = useStore(s => s.history)
  const list = useStore(s => s.list)

  const close = () => {
    if (location.state?.background) navigate(-1)
    else navigate('/')
  }

  useEffect(() => {
    let alive = true
    setError(null)
    setItem(seed && (seed.imdb === id || seed.id === id) ? seed : null)
    setEpisodes(null)
    setSeason(null)
    setTrailerOn(false)
    rootRef.current?.scrollTo({ top: 0 })
    getDetails(type, id)
      .then(d => alive && setItem(d))
      .catch(e => alive && setError(e.message))
    return () => {
      alive = false
    }
  }, [type, id])

  useEffect(() => {
    const onKey = e => e.key === 'Escape' && close()
    window.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  })

  const entry = item?.imdb ? history[`${type}:${item.imdb}`] : null
  const inMyList = item ? list.some(x => x.key === item.key || (item.imdb && x.imdb === item.imdb)) : false

  // Saison par défaut = celle en cours
  useEffect(() => {
    if (!item?.seasons?.length || season != null) return
    const s = entry?.nextUp?.season || entry?.lastEpisode?.season || item.seasons[0].season
    setSeason(item.seasons.some(x => x.season === s) ? s : item.seasons[0].season)
  }, [item, entry, season])

  useEffect(() => {
    if (!item?.seasons?.length || season == null || !item.imdb) return
    let alive = true
    setEpisodes(null)
    getSeason(item, season)
      .then(e => alive && setEpisodes(e))
      .catch(() => alive && setEpisodes([]))
    return () => {
      alive = false
    }
  }, [item, season])

  useEffect(() => {
    if (!item?.trailer || !canAutoplayTrailers()) return
    const t = setTimeout(() => setTrailerOn(true), 1800)
    return () => clearTimeout(t)
  }, [item?.trailer])

  const mainAction = useMemo(() => {
    if (!item) return null
    if (type === 'movie') {
      if (entry && entry.status === 'enc' && entry.progress > 30 && entry.duration) {
        return { label: 'Reprendre', sub: `${fmtTime(entry.duration - entry.progress)} restantes`, run: () => openPicker(item) }
      }
      return { label: entry?.status === 'fin' ? 'Revoir' : 'Lecture', run: () => openPicker(item) }
    }
    const ep = entry?.nextUp || entry?.lastEpisode
    if (ep) {
      const verb = entry?.nextUp ? 'Lecture' : 'Reprendre'
      return { label: `${verb} S${ep.season}:É${ep.episode}`, run: () => openPicker(item, ep) }
    }
    const first = episodes?.[0]
    if (first) return { label: `Lecture S${first.season}:É${first.episode}`, run: () => openPicker(item, first) }
    return { label: 'Lecture', run: () => toast('Chargement des épisodes…') }
  }, [item, entry, episodes, type])

  const match = item ? matchScore(item, history) : null

  const markWatched = () => {
    if (!item?.imdb) return
    upsertEntry(item, p => ({ status: 'fin', finishedAt: Date.now(), progress: p.duration || 0 }))
    openRating(item, 'end')
  }

  const content = (
    <motion.div
      className="modal"
      initial={asPage ? false : { opacity: 0, y: 40, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 30, scale: 0.97 }}
      transition={{ type: 'spring', damping: 30, stiffness: 280 }}
      onClick={e => e.stopPropagation()}
    >
      <button className="modal-close" onClick={close} aria-label="Fermer">
        <Close />
      </button>

      <div className="detail-hero">
        {item?.backdrop && <img src={item.backdropHd || item.backdrop} alt="" />}
        {trailerOn && item?.trailer && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 1, delay: 0.7 }} style={{ position: 'absolute', inset: 0, overflow: 'hidden' }}>
            <Trailer ref={trailerRef} id={item.trailer} start={4} />
          </motion.div>
        )}
        <div className="detail-hero-content">
          {item?.logo ? (
            <img className="hero-logo" src={item.logo} alt={item.title} />
          ) : (
            <h1 className="hero-title">{item?.title || ' '}</h1>
          )}
          {item && (
            <div className="detail-actions">
              <button className="btn btn-primary" onClick={mainAction?.run} disabled={!item.imdb}>
                <Play /> {mainAction?.label}
              </button>
              <button className={'icon-btn' + (inMyList ? ' on' : '')} onClick={() => toggleList(item)} aria-label="Ma liste" title="Ma liste">
                {inMyList ? <Check /> : <Plus />}
              </button>
              <button className={'icon-btn' + (entry?.rating ? ' on' : '')} onClick={() => item.imdb && openRating(item, 'manual')} aria-label="Noter" title="Noter">
                <Star />
              </button>
            </div>
          )}
        </div>
        {trailerOn && (
          <button
            className="icon-btn mute-btn"
            onClick={() => {
              muted ? trailerRef.current?.unmute() : trailerRef.current?.mute()
              setMuted(!muted)
            }}
            aria-label="Son"
          >
            {muted ? <Mute /> : <Volume />}
          </button>
        )}
      </div>

      <div className="detail-body">
        {error && <div className="empty">{error}</div>}
        {!item && !error && <div className="loading-line" style={{ margin: '20px 0' }} />}
        {item && (
          <>
            <div className="detail-grid">
              <div>
                <div className="detail-meta">
                  {match && <span className="match">{match}% pour toi</span>}
                  {item.year && <span>{item.year}</span>}
                  <span className="pill">{typeLabel(item.type)}</span>
                  {item.cert && <span className="pill">{item.cert}</span>}
                  {item.type === 'movie' && fmtRuntime(item.runtime) && <span>{fmtRuntime(item.runtime)}</span>}
                  {item.seasons?.length > 0 && <span>{item.seasons.length} saison{item.seasons.length > 1 ? 's' : ''}</span>}
                  {item.vote ? <span>★ {item.vote}</span> : null}
                </div>
                {mainAction?.sub && (
                  <div style={{ marginBottom: 14 }}>
                    <div className="progress" style={{ position: 'static', height: 4, maxWidth: 320, marginBottom: 6 }}>
                      <span style={{ width: `${Math.round((entry.progress / entry.duration) * 100)}%` }} />
                    </div>
                    <span className="row-sub">{mainAction.sub}</span>
                  </div>
                )}
                {item.tagline && <p className="tagline">{item.tagline}</p>}
                <p className="detail-overview">{item.overview || 'Pas de résumé disponible.'}</p>
                {entry && (
                  <div className="tracking">
                    <span className={'chip ' + (entry.status === 'fin' ? 'good' : entry.status === 'abd' ? 'bad' : 'gold')}>
                      {STATUS_LABEL[entry.status] || 'Suivi'}
                    </span>
                    {entry.rating ? (
                      <span className="chip gold">
                        <Star /> {entry.rating}/5
                      </span>
                    ) : null}
                    {entry.hooked && <span className="chip">{HOOK_LABEL[entry.hooked]}</span>}
                    <button className="chip" onClick={() => openRating(item, 'manual')}>
                      Modifier
                    </button>
                    <button
                      className="chip"
                      onClick={() => {
                        removeEntry(item.type, item.imdb)
                        toast('Retiré de ton suivi')
                      }}
                    >
                      Retirer du suivi
                    </button>
                  </div>
                )}
                {!entry && item.imdb && (
                  <div className="tracking">
                    <button className="chip" onClick={markWatched}>
                      <Check /> Déjà vu
                    </button>
                  </div>
                )}
              </div>
              <div>
                {item.cast?.length > 0 && (
                  <p className="kv">
                    <b>Distribution : </b>
                    <span>{item.cast.slice(0, 5).map(c => c.name).join(', ')}</span>
                  </p>
                )}
                {item.genres?.length > 0 && (
                  <p className="kv">
                    <b>Genres : </b>
                    <span>{item.genres.join(', ')}</span>
                  </p>
                )}
                {item.creators?.length > 0 && (
                  <p className="kv">
                    <b>{item.type === 'series' ? 'Création' : 'Réalisation'} : </b>
                    <span>{[...new Set(item.creators)].slice(0, 3).join(', ')}</span>
                  </p>
                )}
                {item.originalTitle && item.originalTitle !== item.title && (
                  <p className="kv">
                    <b>Titre original : </b>
                    <span>{item.originalTitle}</span>
                  </p>
                )}
              </div>
            </div>

            {item.type === 'series' && item.seasons?.length > 0 && (
              <>
                <div className="section-title">
                  Épisodes
                  <span style={{ marginLeft: 'auto' }} />
                  {item.seasons.length > 1 ? (
                    <div className="season-select">
                      <select value={season ?? ''} onChange={e => setSeason(Number(e.target.value))}>
                        {item.seasons.map(s => (
                          <option key={s.season} value={s.season}>
                            {s.name || `Saison ${s.season}`}
                          </option>
                        ))}
                      </select>
                    </div>
                  ) : (
                    <span className="row-sub">{item.seasons[0].name}</span>
                  )}
                </div>
                {!episodes && <div className="loading-line" />}
                <div className="episodes">
                  {episodes?.map(ep => {
                    const st = entry?.episodes?.[`${ep.season}:${ep.episode}`]
                    const pct = st?.d ? st.t / st.d : null
                    const current = (entry?.nextUp || entry?.lastEpisode)?.id === ep.id
                    const future = ep.released && new Date(ep.released) > new Date()
                    return (
                      <div
                        key={ep.id}
                        className={'episode' + (current ? ' current' : '')}
                        onClick={() => (future ? toast('Cet épisode n’est pas encore sorti') : openPicker(item, ep))}
                        style={future ? { opacity: 0.5 } : undefined}
                      >
                        <div className="episode-num">{ep.episode}</div>
                        <div className="episode-thumb">
                          {ep.thumbnail && <img src={ep.thumbnail} alt="" loading="lazy" />}
                          <div className="play-over">
                            <Play />
                          </div>
                          {pct != null && !st.done && (
                            <div className="progress">
                              <span style={{ width: `${Math.max(4, pct * 100)}%` }} />
                            </div>
                          )}
                        </div>
                        <div>
                          <div className="episode-top">
                            <div className="episode-title">
                              {ep.episode}. {ep.title}
                              {st?.done && (
                                <span className="done-mark">
                                  <Check /> Vu
                                </span>
                              )}
                              {st?.r ? <span className="done-mark" style={{ color: 'var(--accent)' }}>★ {st.r}</span> : null}
                            </div>
                            {ep.runtime ? <div className="episode-dur">{ep.runtime} min</div> : null}
                          </div>
                          <p className="episode-ov">{future ? `Sortie le ${new Date(ep.released).toLocaleDateString('fr-FR')}` : ep.overview}</p>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </>
            )}

            {item.cast?.some(c => c.photo) && (
              <>
                <div className="section-title">Casting</div>
                <div className="cast no-scrollbar">
                  {item.cast.map(c => (
                    <div className="cast-item" key={c.name + c.role}>
                      <div className="ph">{c.photo ? <img src={c.photo} alt="" loading="lazy" /> : c.name[0]}</div>
                      <div className="n">{c.name}</div>
                      {c.role && <div className="r">{c.role}</div>}
                    </div>
                  ))}
                </div>
              </>
            )}

            {item.similar?.length > 0 && (
              <>
                <div className="section-title">
                  <Sparkle width="20" height="20" style={{ color: 'var(--accent)' }} /> Dans le même univers
                </div>
                <div className="grid-cards">
                  {item.similar.map(s => {
                    const m = matchScore(s, history)
                    return (
                      <div className="sim-card" key={s.key} onClick={() => openTitle(s)}>
                        <div className="sim-img">{(s.backdrop || s.poster) && <img src={s.backdrop || s.poster} alt="" loading="lazy" />}</div>
                        <div className="sim-body">
                          <div className="sim-title">{s.title}</div>
                          <div className="sim-meta">
                            {m && <span className="match">{m}%</span>}
                            {s.year && <span>{s.year}</span>}
                            {s.vote ? <span>★ {s.vote}</span> : null}
                          </div>
                          <p>{s.overview}</p>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </>
            )}
          </>
        )}
      </div>
    </motion.div>
  )

  return (
    <div className="modal-root" ref={rootRef} onClick={close}>
      {!asPage && <motion.div className="modal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} />}
      {content}
    </div>
  )
}
