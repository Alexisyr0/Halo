import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import Hls from 'hls.js'
import {
  Back, Play, Pause, Rewind, Forward, Volume, Mute, Fullscreen, ExitFull, Subs, Layers, Next, External, Link as LinkIcon, Check, Star, Close
} from '../components/Icons.jsx'
import { goWatch } from '../components/SourcePicker.jsx'
import { getEntry, upsertEntry, useStore } from '../lib/store.js'
import { getDetails, getSeason } from '../lib/meta.js'
import { fetchStreams, fetchSubtitles } from '../lib/stremio.js'
import { describeStream, externalLinks, isIOS } from '../lib/streams.js'
import { openPicker, openRating, toast } from '../lib/ui.js'
import { fmtTime } from '../lib/util.js'

const LANGS = {
  fre: 'Français', fra: 'Français', fr: 'Français', eng: 'Anglais', en: 'Anglais', spa: 'Espagnol', es: 'Espagnol',
  ger: 'Allemand', deu: 'Allemand', de: 'Allemand', ita: 'Italien', it: 'Italien', por: 'Portugais', pt: 'Portugais',
  dut: 'Néerlandais', nld: 'Néerlandais', nl: 'Néerlandais', jpn: 'Japonais', ja: 'Japonais', kor: 'Coréen', ko: 'Coréen',
  ara: 'Arabe', ar: 'Arabe', rus: 'Russe', ru: 'Russe', pob: 'Portugais (BR)'
}
const langName = l => LANGS[String(l || '').toLowerCase()] || l || 'Inconnu'

function srtToVtt(text) {
  if (/^WEBVTT/.test(text.trim())) return text
  return 'WEBVTT\n\n' + text.replace(/\r/g, '').replace(/(\d\d:\d\d:\d\d),(\d\d\d)/g, '$1.$2')
}

function readState(location) {
  if (location.state?.stream) return location.state
  try {
    return JSON.parse(sessionStorage.getItem('halo.watch') || 'null')
  } catch {
    return null
  }
}

export default function Player() {
  const params = useParams()
  const location = useLocation()
  const navigate = useNavigate()
  const initial = useMemo(() => readState(location), [location])
  const settings = useStore(s => s.settings)

  const [item] = useState(initial?.item || null)
  const [video, setVideo] = useState(initial?.video || null)
  const [stream, setStream] = useState(initial?.stream || null)
  const alternatives = initial?.alternatives || []
  const addonName = initial?.addonName

  const wrap = useRef(null)
  const vref = useRef(null)
  const hlsRef = useRef(null)
  const hideTimer = useRef(null)
  const sessionWatched = useRef(0)
  const lastTick = useRef(0)
  const exiting = useRef(false)

  const [playing, setPlaying] = useState(false)
  const [time, setTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [buffered, setBuffered] = useState(0)
  const [waiting, setWaiting] = useState(true)
  const [uiVisible, setUiVisible] = useState(true)
  const [volume, setVolume] = useState(() => Number(localStorage.getItem('halo.vol') || 1))
  const [muted, setMuted] = useState(false)
  const [full, setFull] = useState(false)
  const [menu, setMenu] = useState(null) // 'subs' | 'sources' | 'audio'
  const [subs, setSubs] = useState([])
  const [activeSub, setActiveSub] = useState(null)
  const [audioTracks, setAudioTracks] = useState([])
  const [error, setError] = useState(null)
  const [resumeFrom, setResumeFrom] = useState(null)
  const [seekHover, setSeekHover] = useState(null)
  const [dragging, setDragging] = useState(false)
  const [next, setNext] = useState(null) // épisode suivant
  const [nextDismissed, setNextDismissed] = useState(false)
  const [epRating, setEpRating] = useState(0)
  const [exitAsk, setExitAsk] = useState(false)

  const valid = !!(item && stream && stream.url)
  const epKey = video ? `${video.season}:${video.episode}` : null

  // ---------- Chargement de la source ----------
  useEffect(() => {
    const v = vref.current
    if (!v || !stream?.url) return
    setError(null)
    setWaiting(true)
    hlsRef.current?.destroy()
    hlsRef.current = null
    const url = stream.url
    const isHls = /\.m3u8(\?|$)/i.test(url)
    if (isHls && !v.canPlayType('application/vnd.apple.mpegurl') && Hls.isSupported()) {
      const hls = new Hls({ maxBufferLength: 60, enableWorker: true })
      hls.loadSource(url)
      hls.attachMedia(v)
      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        setAudioTracks(hls.audioTracks.map((t, i) => ({ id: i, label: t.name || langName(t.lang), active: i === hls.audioTrack })))
        v.play().catch(() => {})
      })
      hls.on(Hls.Events.ERROR, (_, data) => {
        if (data.fatal) setError('hls')
      })
      hlsRef.current = hls
    } else {
      v.src = url
      v.play().catch(() => {})
    }
    return () => {
      hlsRef.current?.destroy()
      hlsRef.current = null
    }
  }, [stream])

  // Reprise automatique
  const onLoaded = () => {
    const v = vref.current
    setDuration(v.duration)
    if (initial?.startAt != null && initial.stream === stream) {
      v.currentTime = initial.startAt
      return
    }
    const e = item && getEntry(item.type, item.imdb)
    let t = 0
    if (e) {
      if (video) {
        const st = e.episodes?.[epKey]
        if (st && !st.done) t = st.t
      } else if (e.status !== 'fin') t = e.progress || 0
    }
    if (t > 30 && t < v.duration * 0.92) {
      v.currentTime = t
      setResumeFrom(t)
      setTimeout(() => setResumeFrom(null), 7000)
    }
    // Pistes audio natives (Safari)
    if (v.audioTracks && v.audioTracks.length > 1) {
      const list = []
      for (let i = 0; i < v.audioTracks.length; i++) {
        const tr = v.audioTracks[i]
        list.push({ id: i, label: tr.label || langName(tr.language), active: tr.enabled })
      }
      setAudioTracks(list)
    }
  }

  // ---------- Sous-titres ----------
  useEffect(() => {
    if (!item) return
    const own = (stream?.subtitles || []).map((s, i) => ({ id: 'own' + i, url: s.url, lang: s.lang }))
    setSubs(own)
    fetchSubtitles(item.type, video?.id || item.imdb)
      .then(list => setSubs(prev => [...prev, ...list.map((s, i) => ({ id: s.id || 'ext' + i, url: s.url, lang: s.lang }))]))
      .catch(() => {})
  }, [item, video, stream])

  const selectSub = useCallback(async sub => {
    const v = vref.current
    ;[...v.querySelectorAll('track')].forEach(t => t.remove())
    for (const tt of v.textTracks) tt.mode = 'disabled'
    setActiveSub(sub?.id || null)
    setMenu(null)
    if (!sub) return
    try {
      const res = await fetch(sub.url)
      const buf = await res.arrayBuffer()
      let text = new TextDecoder('utf-8').decode(buf)
      if (text.includes('\uFFFD')) text = new TextDecoder('windows-1252').decode(buf)
      const blob = new Blob([srtToVtt(text)], { type: 'text/vtt' })
      const track = document.createElement('track')
      track.kind = 'subtitles'
      track.label = langName(sub.lang)
      track.srclang = String(sub.lang || 'fr').slice(0, 2)
      track.src = URL.createObjectURL(blob)
      track.default = true
      v.appendChild(track)
      setTimeout(() => {
        for (const tt of v.textTracks) tt.mode = tt.label === track.label ? 'showing' : 'disabled'
      }, 50)
    } catch {
      toast('Sous-titres indisponibles')
      setActiveSub(null)
    }
  }, [])

  // ---------- Épisode suivant ----------
  useEffect(() => {
    if (!item || item.type !== 'series' || !video) return
    let alive = true
    ;(async () => {
      try {
        const d = await getDetails('series', item.imdb)
        const eps = await getSeason({ ...d, imdb: item.imdb }, video.season)
        const idx = eps.findIndex(e => e.episode === video.episode)
        let n = idx >= 0 ? eps[idx + 1] : null
        if (!n) {
          const ns = d.seasons?.find(s => s.season === video.season + 1)
          if (ns) n = (await getSeason({ ...d, imdb: item.imdb }, ns.season))[0]
        }
        if (n && n.released && new Date(n.released) > new Date()) n = null
        if (alive) setNext(n || false)
      } catch {
        if (alive) setNext(false)
      }
    })()
    return () => {
      alive = false
    }
  }, [item, video])

  // ---------- Sauvegarde du suivi ----------
  const save = useCallback(() => {
    const v = vref.current
    if (!v || !item || !v.duration || !isFinite(v.duration)) return
    const t = v.currentTime
    const d = v.duration
    const pct = t / d
    if (t < 5) return
    if (item.type === 'movie') {
      upsertEntry(item, p => ({
        progress: t,
        duration: d,
        lastWatched: Date.now(),
        status: pct >= 0.9 ? 'fin' : p.status === 'fin' ? 'fin' : 'enc',
        finishedAt: pct >= 0.9 ? p.finishedAt || Date.now() : p.finishedAt || null
      }))
    } else {
      const done = pct >= 0.9
      upsertEntry(item, p => {
        const eps = { ...(p.episodes || {}) }
        eps[epKey] = { ...(eps[epKey] || {}), t, d, done: done || eps[epKey]?.done || false, at: Date.now() }
        const out = {
          episodes: eps,
          progress: t,
          duration: d,
          lastWatched: Date.now(),
          lastEpisode: { id: video.id, season: video.season, episode: video.episode, title: video.title, thumbnail: video.thumbnail },
          status: p.status === 'abd' ? 'enc' : p.status === 'fin' && !done ? 'enc' : p.status || 'enc'
        }
        if (done) {
          out.nextUp = next ? { id: next.id, season: next.season, episode: next.episode, title: next.title, thumbnail: next.thumbnail } : null
          if (next === false) {
            out.status = 'fin'
            out.finishedAt = p.finishedAt || Date.now()
          }
        } else out.nextUp = null
        return out
      })
    }
  }, [item, video, epKey, next])

  // tick de progression
  const onTime = () => {
    const v = vref.current
    setTime(v.currentTime)
    if (v.buffered.length) setBuffered(v.buffered.end(v.buffered.length - 1))
    const now = Date.now()
    if (!v.paused && lastTick.current) sessionWatched.current += Math.min(2, (now - lastTick.current) / 1000)
    lastTick.current = now
  }
  useEffect(() => {
    const t = setInterval(save, 5000)
    return () => {
      clearInterval(t)
      save()
    }
  }, [save])

  // ---------- Sortie ----------
  const leave = useCallback(
    (force = false) => {
      const v = vref.current
      const pct = v && v.duration ? v.currentTime / v.duration : 0
      save()
      if (!force && item && pct > 0.03 && pct < 0.9 && sessionWatched.current > 120 && !video) {
        v?.pause()
        setExitAsk(true)
        return
      }
      exiting.current = true
      if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {})
      const back = () => (window.history.length > 1 ? navigate(-1) : navigate('/'))
      back()
      if (item && pct >= 0.9) {
        const e = getEntry(item.type, item.imdb)
        if (item.type === 'movie' || e?.status === 'fin') setTimeout(() => openRating(item, 'end'), 450)
      }
    },
    [item, video, save, navigate]
  )

  const onEnded = () => {
    save()
    if (item?.type === 'series' && next && settings.autoplayNext) {
      playNext()
      return
    }
    leave(true)
  }

  const playNext = useCallback(async () => {
    if (!next || !item) return
    save()
    if (epRating) {
      upsertEntry(item, p => ({ episodes: { ...p.episodes, [epKey]: { ...(p.episodes?.[epKey] || {}), r: epRating } } }))
    }
    toast('Recherche de la meilleure source…')
    const found = []
    await new Promise(resolve => {
      const timer = setTimeout(resolve, 9000)
      fetchStreams('series', next.id, (addon, streams, last) => {
        streams.forEach(s => found.push({ s, d: describeStream(s), addon }))
        if (last) {
          clearTimeout(timer)
          resolve()
        }
      })
    })
    const prevD = describeStream(stream)
    const best = found
      .filter(x => x.d.playable)
      .map(x => ({ ...x, score: x.d.rank + (x.addon?.manifest?.name === addonName ? 15 : 0) + (x.d.quality === prevD.quality ? 10 : 0) }))
      .sort((a, b) => b.score - a.score)[0]
    if (!best) {
      openPicker(item, next)
      navigate(-1)
      return
    }
    setNextDismissed(false)
    setEpRating(0)
    sessionWatched.current = 0
    goWatch(navigate, item, next, best.s, { addonName: best.addon?.manifest?.name, alternatives: found.filter(x => x.d.playable).map(x => x.s), replace: true })
    setVideo(next)
    setStream(best.s)
    setNext(null)
  }, [next, item, stream, addonName, epRating, epKey, save, navigate])

  // ---------- Contrôles ----------
  const poke = useCallback(() => {
    setUiVisible(true)
    clearTimeout(hideTimer.current)
    hideTimer.current = setTimeout(() => {
      if (!vref.current?.paused) setUiVisible(false)
    }, 3200)
  }, [])

  const toggle = () => {
    const v = vref.current
    if (v.paused) v.play().catch(() => {})
    else v.pause()
    poke()
  }
  const seekBy = s => {
    const v = vref.current
    v.currentTime = Math.max(0, Math.min(v.duration || 0, v.currentTime + s))
    poke()
  }
  const setVol = val => {
    const v = vref.current
    v.volume = val
    v.muted = val === 0
    setVolume(val)
    setMuted(val === 0)
    localStorage.setItem('halo.vol', String(val))
  }
  const toggleFull = () => {
    const v = vref.current
    if (isIOS() && v.webkitEnterFullscreen) return v.webkitEnterFullscreen()
    if (document.fullscreenElement) document.exitFullscreen()
    else wrap.current.requestFullscreen?.()
  }

  useEffect(() => {
    const onFs = () => setFull(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', onFs)
    return () => document.removeEventListener('fullscreenchange', onFs)
  }, [])

  useEffect(() => {
    if (vref.current) vref.current.volume = volume
  }, [])

  useEffect(() => {
    const onKey = e => {
      if (e.target.tagName === 'INPUT' && e.target.type !== 'range') return
      const v = vref.current
      if (!v) return
      switch (e.key) {
        case ' ':
        case 'k':
          e.preventDefault()
          toggle()
          break
        case 'ArrowLeft':
          seekBy(-10)
          break
        case 'ArrowRight':
          seekBy(10)
          break
        case 'ArrowUp':
          e.preventDefault()
          setVol(Math.min(1, v.volume + 0.1))
          poke()
          break
        case 'ArrowDown':
          e.preventDefault()
          setVol(Math.max(0, v.volume - 0.1))
          poke()
          break
        case 'f':
          toggleFull()
          break
        case 'm':
          setVol(v.muted || v.volume === 0 ? Number(localStorage.getItem('halo.vol') || 1) || 1 : 0)
          break
        case 'n':
          if (next) playNext()
          break
        case 'Escape':
          if (menu) setMenu(null)
          else if (!document.fullscreenElement) leave()
          break
        default:
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  useEffect(() => {
    poke()
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = ''
      clearTimeout(hideTimer.current)
    }
  }, [poke])

  // Sous-titres FR par défaut si dispo
  useEffect(() => {
    if (activeSub || !subs.length || !settings.subtitleLang) return
    const want = settings.subtitleLang
    const s = subs.find(x => String(x.lang).toLowerCase().startsWith(want.slice(0, 2)))
    if (s && settings.autoSubs) selectSub(s)
  }, [subs])

  // ---------- Barre de progression ----------
  const seekFromEvent = e => {
    const rect = e.currentTarget.getBoundingClientRect()
    const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width))
    return x
  }
  const onSeekDown = e => {
    e.currentTarget.setPointerCapture(e.pointerId)
    setDragging(true)
    const x = seekFromEvent(e)
    vref.current.currentTime = x * duration
    setTime(x * duration)
  }
  const onSeekMove = e => {
    const x = seekFromEvent(e)
    setSeekHover({ x, t: x * duration })
    if (dragging) {
      vref.current.currentTime = x * duration
      setTime(x * duration)
    }
  }

  if (!valid) {
    return (
      <div className="player" style={{ display: 'grid', placeItems: 'center' }}>
        <div className="p-error-card">
          <h3>Rien à lire ici</h3>
          <p>La session de lecture a expiré. Retourne sur la fiche pour choisir une source.</p>
          <button className="btn btn-primary" onClick={() => navigate('/')}>
            Retour à l'accueil
          </button>
        </div>
      </div>
    )
  }

  const pct = duration ? time / duration : 0
  const remaining = duration - time
  const showNext = item.type === 'series' && next && !nextDismissed && duration > 0 && remaining < Math.max(35, duration * 0.035)
  const ios = isIOS()
  const subtitle = video ? `S${video.season}:É${video.episode} · ${video.title || ''}` : item.year

  return (
    <div
      ref={wrap}
      className={'player' + (!uiVisible && playing && !menu ? ' hide-ui' : '')}
      onMouseMove={poke}
      onTouchStart={poke}
    >
      <video
        ref={vref}
        playsInline
        autoPlay
        crossOrigin={undefined}
        onLoadedMetadata={onLoaded}
        onTimeUpdate={onTime}
        onPlay={() => {
          setPlaying(true)
          lastTick.current = Date.now()
          poke()
        }}
        onPause={() => {
          setPlaying(false)
          setUiVisible(true)
          save()
        }}
        onWaiting={() => setWaiting(true)}
        onPlaying={() => setWaiting(false)}
        onCanPlay={() => setWaiting(false)}
        onEnded={onEnded}
        onError={() => !hlsRef.current && setError('media')}
        onClick={e => {
          if (window.matchMedia('(hover: hover)').matches) toggle()
          else setUiVisible(u => !u)
        }}
        onDoubleClick={toggleFull}
      />

      {waiting && !error && <div className="p-spinner" />}

      <div className="p-ui" onClick={e => e.target === e.currentTarget && (window.matchMedia('(hover: hover)').matches ? toggle() : setUiVisible(false))}>
        <div className="p-top">
          <button className="p-btn" onClick={() => leave()} aria-label="Retour">
            <Back />
          </button>
          <div className="p-title">
            {item.title}
            {subtitle && <small>{subtitle}</small>}
          </div>
        </div>

        <div className="p-center">
          <button className="p-skip" onClick={() => seekBy(-10)} aria-label="Reculer de 10 s">
            <Rewind />
          </button>
          <AnimatePresence mode="wait" initial={false}>
            <motion.button
              key={playing ? 'pause' : 'play'}
              className="p-big"
              onClick={toggle}
              initial={{ scale: 0.7, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.7, opacity: 0 }}
              transition={{ duration: 0.15 }}
              aria-label={playing ? 'Pause' : 'Lecture'}
            >
              {playing ? <Pause /> : <Play />}
            </motion.button>
          </AnimatePresence>
          <button className="p-skip" onClick={() => seekBy(10)} aria-label="Avancer de 10 s">
            <Forward />
          </button>
        </div>

        <div className="p-bottom">
          <div
            className={'p-seek' + (dragging ? ' drag' : '')}
            onPointerDown={onSeekDown}
            onPointerMove={onSeekMove}
            onPointerUp={() => setDragging(false)}
            onPointerLeave={() => !dragging && setSeekHover(null)}
          >
            <div className="p-seek-rail">
              <div className="p-seek-buf" style={{ width: `${duration ? (buffered / duration) * 100 : 0}%` }} />
              <div className="p-seek-fill" style={{ width: `${pct * 100}%` }} />
              <div className="p-seek-knob" style={{ left: `${pct * 100}%` }} />
            </div>
            {seekHover && (
              <div className="p-seek-tip" style={{ left: `${seekHover.x * 100}%` }}>
                {fmtTime(seekHover.t)}
              </div>
            )}
          </div>
          <div className="p-row">
            <button className="p-btn sm" onClick={toggle} aria-label="Lecture/Pause">
              {playing ? <Pause /> : <Play />}
            </button>
            <div className="p-vol">
              <button className="p-btn sm" onClick={() => setVol(muted || volume === 0 ? 1 : 0)} aria-label="Son">
                {muted || volume === 0 ? <Mute /> : <Volume />}
              </button>
              <input type="range" min="0" max="1" step="0.02" value={muted ? 0 : volume} onChange={e => setVol(Number(e.target.value))} aria-label="Volume" />
            </div>
            <span className="p-time">
              {fmtTime(time)} / {fmtTime(duration)}
            </span>
            <span className="spacer" />
            {next && (
              <button className="p-btn sm" onClick={playNext} aria-label="Épisode suivant" title="Épisode suivant (N)">
                <Next />
              </button>
            )}
            {(subs.length > 0 || audioTracks.length > 1) && (
              <button className="p-btn sm" onClick={() => setMenu(menu === 'subs' ? null : 'subs')} aria-label="Audio et sous-titres">
                <Subs />
              </button>
            )}
            {alternatives.length > 1 && (
              <button className="p-btn sm" onClick={() => setMenu(menu === 'sources' ? null : 'sources')} aria-label="Sources">
                <Layers />
              </button>
            )}
            <button className="p-btn sm" onClick={toggleFull} aria-label="Plein écran">
              {full ? <ExitFull /> : <Fullscreen />}
            </button>
          </div>
        </div>
      </div>

      <AnimatePresence>
        {menu === 'subs' && (
          <motion.div className="p-menu" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 10 }}>
            {audioTracks.length > 1 && (
              <>
                <h4>Audio</h4>
                {audioTracks.map(t => (
                  <button
                    key={t.id}
                    className={t.active ? 'active' : ''}
                    onClick={() => {
                      const v = vref.current
                      if (hlsRef.current) hlsRef.current.audioTrack = t.id
                      else if (v.audioTracks) for (let i = 0; i < v.audioTracks.length; i++) v.audioTracks[i].enabled = i === t.id
                      setAudioTracks(a => a.map(x => ({ ...x, active: x.id === t.id })))
                      setMenu(null)
                    }}
                  >
                    {t.active && <Check />} {t.label}
                  </button>
                ))}
              </>
            )}
            <h4>Sous-titres</h4>
            <button className={!activeSub ? 'active' : ''} onClick={() => selectSub(null)}>
              {!activeSub && <Check />} Désactivés
            </button>
            {subs.slice(0, 40).map(s => (
              <button key={s.id + s.url} className={activeSub === s.id ? 'active' : ''} onClick={() => selectSub(s)}>
                {activeSub === s.id && <Check />} {langName(s.lang)}
              </button>
            ))}
          </motion.div>
        )}
        {menu === 'sources' && (
          <motion.div className="p-menu" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 10 }}>
            <h4>Changer de source</h4>
            {alternatives.map((s, i) => {
              const d = describeStream(s)
              return (
                <button
                  key={i}
                  className={s.url === stream.url ? 'active' : ''}
                  onClick={() => {
                    const t = vref.current.currentTime
                    setStream(s)
                    setMenu(null)
                    const once = () => {
                      vref.current.currentTime = t
                      vref.current.removeEventListener('loadedmetadata', once)
                    }
                    vref.current.addEventListener('loadedmetadata', once)
                  }}
                >
                  {s.url === stream.url && <Check />} {d.quality || 'Source'} {d.hdr ? `· ${d.hdr}` : ''} {d.size ? `· ${d.size}` : ''}{' '}
                  <span style={{ color: 'var(--muted)', fontSize: 12 }}>{(s.name || '').split('\n')[0]}</span>
                </button>
              )
            })}
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {resumeFrom != null && (
          <motion.div className="p-resume" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            <button
              className="btn btn-ghost btn-sm"
              onClick={() => {
                vref.current.currentTime = 0
                setResumeFrom(null)
              }}
            >
              Reprise à {fmtTime(resumeFrom)} · Recommencer
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showNext && (
          <motion.div className="p-next" initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 40 }} transition={{ type: 'spring', damping: 28, stiffness: 260 }}>
            <div className="p-next-img">
              {next.thumbnail && <img src={next.thumbnail} alt="" />}
              <button className="modal-close" style={{ top: 10, right: 10, width: 32, height: 32 }} onClick={() => setNextDismissed(true)} aria-label="Masquer">
                <Close />
              </button>
            </div>
            <div className="p-next-body">
              <small>Épisode suivant</small>
              <h4>
                S{next.season}:É{next.episode} · {next.title}
              </h4>
              <div className="p-next-rate">
                Cet épisode :
                {[1, 2, 3, 4, 5].map(n => (
                  <button key={n} className={'star' + (n <= epRating ? ' on' : '')} onClick={() => setEpRating(n === epRating ? 0 : n)} aria-label={`${n}/5`}>
                    <Star />
                  </button>
                ))}
              </div>
              <button className="btn btn-primary btn-sm" onClick={playNext}>
                {settings.autoplayNext && (
                  <motion.span className="fill" initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: Math.max(5, remaining - 1), ease: 'linear' }} />
                )}
                <Play /> Lancer maintenant
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {exitAsk && (
        <div className="p-error">
          <motion.div className="p-error-card" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }}>
            <h3>Tu reviendras le finir ?</h3>
            <p>
              Tu en es à {Math.round(pct * 100)} %. Dis-moi si ça t'accroche pour affiner tes recos.
            </p>
            <div className="row-btns">
              <button className="btn btn-primary" onClick={() => leave(true)}>
                Oui, plus tard
              </button>
              <button
                className="btn btn-ghost"
                onClick={() => {
                  setExitAsk(false)
                  leave(true)
                  setTimeout(() => openRating(item, 'drop'), 450)
                }}
              >
                Pas accroché
              </button>
              <button
                className="btn btn-quiet"
                onClick={() => {
                  setExitAsk(false)
                  vref.current.play()
                }}
              >
                Continuer
              </button>
            </div>
          </motion.div>
        </div>
      )}

      {error && (
        <div className="p-error">
          <div className="p-error-card">
            <h3>Lecture impossible dans le navigateur</h3>
            <p>
              Cette source utilise un format que {ios ? 'Safari' : 'ton navigateur'} ne sait pas lire (souvent MKV, HEVC ou un son DTS/AC3).
              Ouvre-la dans un lecteur dédié ou choisis une autre source.
            </p>
            <div className="row-btns">
              {externalLinks(stream.url)
                .filter(l => l.platform === 'all' || (ios ? l.platform === 'ios' : l.platform === 'mac'))
                .map(l => (
                  <a key={l.id} className="btn btn-ghost btn-sm" href={l.href}>
                    <External /> {l.label}
                  </a>
                ))}
              <button className="btn btn-ghost btn-sm" onClick={() => navigator.clipboard?.writeText(stream.url).then(() => toast('Lien copié'))}>
                <LinkIcon /> Copier le lien
              </button>
              <button
                className="btn btn-primary btn-sm"
                onClick={() => {
                  exiting.current = true
                  navigate(-1)
                  setTimeout(() => openPicker(item, video), 300)
                }}
              >
                Autre source
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
