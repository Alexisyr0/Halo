import { useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import { Card } from '../components/Row.jsx'
import { useStore } from '../lib/store.js'
import { openRating } from '../lib/ui.js'
import { timeAgo, typeLabel } from '../lib/util.js'

const TABS = [
  { id: 'list', label: 'Ma liste' },
  { id: 'enc', label: 'En cours' },
  { id: 'fin', label: 'Terminés' },
  { id: 'abd', label: 'Abandonnés' }
]
const HOOK = { fort: 'Accroché', moyen: 'Moyen', non: 'Pas accroché' }

export default function MyList() {
  const [tab, setTab] = useState('list')
  const list = useStore(s => s.list)
  const history = useStore(s => s.history)
  const entries = useMemo(() => Object.values(history).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)), [history])

  const counts = {
    list: list.length,
    enc: entries.filter(e => e.status === 'enc').length,
    fin: entries.filter(e => e.status === 'fin').length,
    abd: entries.filter(e => e.status === 'abd').length
  }
  const rated = entries.filter(e => e.rating)
  const avg = rated.length ? (rated.reduce((s, e) => s + e.rating, 0) / rated.length).toFixed(1) : null

  const items =
    tab === 'list'
      ? list.map(l => ({ item: l, entry: l.imdb ? history[`${l.type}:${l.imdb}`] : null }))
      : entries
          .filter(e => e.status === tab)
          .map(e => ({
            item: { key: `${e.type}:${e.id}`, id: e.id, imdb: e.id, tmdbId: e.tmdbId, type: e.type, title: e.title, year: e.year, poster: e.poster, backdrop: e.backdrop, genres: e.genres },
            entry: e
          }))

  return (
    <main className="page">
      <h1>Mon suivi</h1>
      <p className="lead">
        {counts.fin} terminé{counts.fin > 1 ? 's' : ''} · {counts.abd} abandonné{counts.abd > 1 ? 's' : ''}
        {avg ? ` · note moyenne ${avg}/5` : ''} — tout ça nourrit tes recos IA.
      </p>
      <div className="tabs">
        {TABS.map(t => (
          <button key={t.id} className={'tab' + (tab === t.id ? ' active' : '')} onClick={() => setTab(t.id)}>
            {t.label}
            <span className="count">{counts[t.id]}</span>
          </button>
        ))}
      </div>
      {items.length === 0 ? (
        <div className="empty">
          {tab === 'list' ? 'Ajoute des titres avec le bouton + pour les retrouver ici.' : 'Rien ici pour l’instant.'}
        </div>
      ) : (
        <div className="poster-grid">
          {items.map(({ item, entry }, i) => (
            <motion.div key={item.key} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i * 0.02, 0.3) }}>
              <Card item={item} variant="poster" />
              <div className="poster-cap">
                {item.title}
                <small>
                  {typeLabel(item.type)}
                  {entry?.rating ? ` · ★ ${entry.rating}/5` : ''}
                  {entry?.hooked ? ` · ${HOOK[entry.hooked]}` : ''}
                  {entry && !entry.rating && entry.status !== 'enc' && (
                    <button style={{ color: 'var(--accent)', fontWeight: 600, marginLeft: 4 }} onClick={() => openRating(item, 'manual')}>
                      · Noter
                    </button>
                  )}
                  {entry?.updatedAt ? <span style={{ display: 'block' }}>{timeAgo(entry.updatedAt)}</span> : null}
                </small>
              </div>
            </motion.div>
          ))}
        </div>
      )}
    </main>
  )
}
