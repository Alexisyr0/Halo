import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { Close, Play, External, Link as LinkIcon, Sparkle } from './Icons.jsx'
import { useUI, closePicker, toast } from '../lib/ui.js'
import { fetchStreams } from '../lib/stremio.js'
import { describeStream, streamLines, externalLinks, isIOS } from '../lib/streams.js'

export function goWatch(navigate, item, video, stream, extra = {}) {
  const payload = { item, video, stream, ...extra }
  try {
    sessionStorage.setItem('halo.watch', JSON.stringify(payload))
  } catch {}
  const vid = video?.id || item.imdb
  navigate(`/watch/${item.type}/${encodeURIComponent(item.imdb)}/${encodeURIComponent(vid)}`, { state: payload, replace: !!extra.replace })
}

export default function SourcePicker() {
  const picker = useUI(s => s.picker)
  return <AnimatePresence>{picker && <Sheet key={picker.at} picker={picker} />}</AnimatePresence>
}

function Sheet({ picker }) {
  const { item, video } = picker
  const navigate = useNavigate()
  const [groups, setGroups] = useState([])
  const [done, setDone] = useState(false)
  const [count, setCount] = useState(null)
  const [openExt, setOpenExt] = useState(null)
  const videoId = video?.id || item.imdb

  useEffect(() => {
    const n = fetchStreams(item.type, videoId, (addon, streams, last) => {
      if (addon && streams.length) {
        const list = streams
          .map(s => ({ s, d: describeStream(s) }))
          .sort((a, b) => b.d.rank - a.d.rank)
        setGroups(g => [...g, { addon, list }])
      }
      if (last) setDone(true)
    })
    setCount(n)
  }, [item.type, videoId])

  const all = useMemo(() => groups.flatMap(g => g.list.map(x => ({ ...x, addon: g.addon }))), [groups])
  const best = useMemo(() => [...all].filter(x => x.d.playable).sort((a, b) => b.d.rank - a.d.rank)[0], [all])

  const play = (s, addon) => {
    closePicker()
    goWatch(navigate, item, video, s, { addonName: addon?.manifest?.name, alternatives: all.filter(x => x.d.playable).slice(0, 30).map(x => x.s) })
  }

  const title = video ? `S${video.season}:É${video.episode} · ${video.title || ''}` : item.year ? String(item.year) : ''
  const ios = isIOS()

  return (
    <div className="sheet-root">
      <motion.div className="sheet-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={closePicker} />
      <motion.div
        className="sheet"
        initial={{ opacity: 0, y: 40, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 30, scale: 0.98 }}
        transition={{ type: 'spring', damping: 30, stiffness: 320 }}
      >
        <div className="sheet-head">
          <div style={{ minWidth: 0 }}>
            <h3>{item.title}</h3>
            <p>{title}</p>
          </div>
          <button className="modal-close" onClick={closePicker} aria-label="Fermer">
            <Close />
          </button>
        </div>
        {!done && <div className="loading-line" />}
        <div className="sheet-scroll">
          {best && (
            <button className="btn btn-accent" style={{ width: 'calc(100% - 20px)', margin: '6px 10px 10px' }} onClick={() => play(best.s, best.addon)}>
              <Sparkle /> Lecture auto · {best.d.quality || 'meilleure source'}
            </button>
          )}
          {groups.map(g => (
            <div className="source-group" key={g.addon.transportUrl}>
              <div className="source-group-title">
                {g.addon.manifest.logo && <img src={g.addon.manifest.logo} alt="" style={{ width: 16, height: 16, borderRadius: 4 }} />}
                {g.addon.manifest.name}
                <span style={{ opacity: 0.6 }}>· {g.list.length}</span>
              </div>
              {g.list.map(({ s, d }, i) => {
                const { name, lines } = streamLines(s)
                const id = g.addon.transportUrl + i
                return (
                  <div key={id}>
                    <button
                      className={'source' + (d.playable ? '' : ' unplayable')}
                      onClick={() => (d.playable ? play(s, g.addon) : s.externalUrl ? window.open(s.externalUrl, '_blank') : toast("Ce type de source n'est pas lisible dans Halo"))}
                    >
                      <div className="source-q">
                        <b>{d.quality || '—'}</b>
                        {d.hdr && <small>{d.hdr === 'Dolby Vision' ? 'DV' : 'HDR'}</small>}
                      </div>
                      <div className="source-main">
                        <div className="source-name">{name || g.addon.manifest.name}</div>
                        {lines.map((l, j) => (
                          <div className="source-line" key={j}>{l}</div>
                        ))}
                        <div className="source-tags">
                          {d.webReady === true && <span className="tag ok">Lecture directe</span>}
                          {d.webReady === 'maybe' && <span className="tag warn">{d.isMkv ? 'MKV' : d.codec || 'Format'} · lecteur externe conseillé</span>}
                          {!d.playable && <span className="tag no">{s.infoHash ? 'Torrent · non pris en charge' : 'Non lisible ici'}</span>}
                          {d.french && <span className="tag">FR</span>}
                          {d.codec && <span className="tag">{d.codec}</span>}
                          {d.size && <span className="tag">{d.size}</span>}
                        </div>
                      </div>
                      {d.playable && (
                        <span
                          className="source-go"
                          onClick={e => {
                            if (d.webReady !== true) {
                              e.stopPropagation()
                              setOpenExt(openExt === id ? null : id)
                            }
                          }}
                        >
                          {d.webReady === true ? <Play /> : <External />}
                        </span>
                      )}
                    </button>
                    {openExt === id && (
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', padding: '0 12px 12px 90px' }}>
                        <button className="btn btn-quiet btn-sm" onClick={() => play(s, g.addon)}>
                          <Play /> Essayer dans Halo
                        </button>
                        {externalLinks(s.url)
                          .filter(l => l.platform === 'all' || (ios ? l.platform === 'ios' : l.platform === 'mac'))
                          .map(l => (
                            <a key={l.id} className="btn btn-quiet btn-sm" href={l.href}>
                              <External /> {l.label}
                            </a>
                          ))}
                        <button
                          className="btn btn-quiet btn-sm"
                          onClick={() => navigator.clipboard?.writeText(s.url).then(() => toast('Lien copié'))}
                        >
                          <LinkIcon /> Copier
                        </button>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          ))}
          {done && groups.length === 0 && (
            <div className="empty">
              {count === 0
                ? "Aucun de tes addons ne fournit de sources pour ce titre. Vérifie tes addons dans Stremio, puis actualise-les dans ton profil Halo."
                : 'Aucune source trouvée pour le moment.'}
            </div>
          )}
          {!done && groups.length === 0 && <div className="empty">Recherche des sources dans tes addons…</div>}
        </div>
      </motion.div>
    </div>
  )
}
