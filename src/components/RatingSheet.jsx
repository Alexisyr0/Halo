import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Star } from './Icons.jsx'
import { useUI, closeRating, toast } from '../lib/ui.js'
import { getEntry, upsertEntry } from '../lib/store.js'

const LABELS = ['', 'Pas pour moi', 'Bof', 'Sympa', "J'ai adoré", 'Coup de cœur']
const HOOK = [
  { id: 'fort', label: 'À fond' },
  { id: 'moyen', label: 'Moyen' },
  { id: 'non', label: 'Pas du tout' }
]
const STATUS = [
  { id: 'fin', label: 'Terminé' },
  { id: 'enc', label: 'En cours' },
  { id: 'abd', label: 'Abandonné' }
]

export default function RatingSheet() {
  const r = useUI(s => s.rating)
  return <AnimatePresence>{r && <Sheet key={r.item.imdb + r.mode} {...r} />}</AnimatePresence>
}

function Sheet({ item, mode, onDone }) {
  const prev = getEntry(item.type, item.imdb) || {}
  const [rating, setRating] = useState(prev.rating || 0)
  const [hover, setHover] = useState(0)
  const [hooked, setHooked] = useState(prev.hooked || (mode === 'drop' ? 'non' : null))
  const [status, setStatus] = useState(mode === 'end' ? 'fin' : mode === 'drop' ? 'abd' : prev.status || 'fin')

  const heading =
    mode === 'end' ? 'Alors, verdict ?' : mode === 'drop' ? 'Tu laisses tomber ?' : 'Ton avis'
  const sub =
    mode === 'end'
      ? `Tu viens de terminer ${item.title}. Ta note affine tes recos.`
      : mode === 'drop'
        ? `On retient que ${item.title} ne t'a pas accroché.`
        : item.title

  const save = () => {
    upsertEntry(item, p => ({
      rating: rating || null,
      hooked,
      status,
      finishedAt: status === 'fin' ? p.finishedAt || Date.now() : p.finishedAt || null,
      droppedAt: status === 'abd' ? Date.now() : null
    }))
    closeRating()
    toast(status === 'fin' ? 'Noté ✓ Tes recos en tiendront compte' : status === 'abd' ? 'Noté, on évitera ce genre' : 'Enregistré')
    onDone?.()
  }
  const later = () => {
    if (mode === 'end') upsertEntry(item, p => ({ status: 'fin', finishedAt: p.finishedAt || Date.now() }))
    closeRating()
    onDone?.()
  }

  const shown = hover || rating

  return (
    <div className="sheet-root" style={{ zIndex: 400 }}>
      <motion.div className="sheet-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={later} />
      <motion.div
        className="sheet"
        style={{ width: 'min(460px, 100%)' }}
        initial={{ opacity: 0, y: 40, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 30, scale: 0.97 }}
        transition={{ type: 'spring', damping: 26, stiffness: 300 }}
      >
        <div className="rate sheet-scroll">
          {item.poster && (
            <div className="rate-poster">
              <img src={item.poster} alt="" />
            </div>
          )}
          <h3>{heading}</h3>
          <p className="sub">{sub}</p>
          <div className="stars" onMouseLeave={() => setHover(0)}>
            {[1, 2, 3, 4, 5].map(n => (
              <button
                key={n}
                className={'star' + (n <= shown ? ' on' : '')}
                onMouseEnter={() => setHover(n)}
                onClick={() => setRating(n === rating ? 0 : n)}
                aria-label={`${n} sur 5`}
              >
                <Star />
              </button>
            ))}
          </div>
          <div className="star-label">{LABELS[shown] || ''}</div>

          <p className="rate-q">Ça t'a accroché ?</p>
          <div className="choices">
            {HOOK.map(h => (
              <button key={h.id} className={'choice' + (hooked === h.id ? ' active' : '')} onClick={() => setHooked(hooked === h.id ? null : h.id)}>
                {h.label}
              </button>
            ))}
          </div>

          {mode === 'manual' && (
            <>
              <p className="rate-q">Statut</p>
              <div className="choices">
                {STATUS.map(s => (
                  <button key={s.id} className={'choice' + (status === s.id ? ' active' : '')} onClick={() => setStatus(s.id)}>
                    {s.label}
                  </button>
                ))}
              </div>
            </>
          )}

          <div className="rate-actions">
            <button className="btn btn-quiet" onClick={later}>
              Plus tard
            </button>
            <button className="btn btn-accent" onClick={save} style={{ height: 40 }}>
              Valider
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  )
}
