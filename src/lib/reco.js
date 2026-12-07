// Recos IA : envoie un profil très compact à Claude, puis retrouve chaque titre.
import { getState, setState } from './store.js'
import { findTitle } from './meta.js'

function compactProfile() {
  const { history, list, settings } = getState()
  const entries = Object.values(history).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))
  const h = entries.slice(0, 60).map(e => {
    const o = { t: e.title, y: e.year, k: e.type === 'series' ? 's' : 'f', s: e.status }
    if (e.rating != null) o.n = e.rating
    if (e.hooked) o.h = e.hooked
    if (e.genres?.length) o.g = e.genres.slice(0, 3)
    return o
  })
  const exclude = [...entries.slice(60).map(e => e.title), ...list.map(l => l.title)].slice(0, 150)
  return { history: h, exclude, hint: settings.hint || '' }
}

export async function refreshReco() {
  const { auth, history } = getState()
  if (!auth?.authKey) throw new Error('Connecte-toi à Stremio pour activer les recos IA')
  const res = await fetch('/api/reco', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ authKey: auth.authKey, profile: compactProfile() })
  })
  const data = await res.json().catch(() => ({}))
  if (res.status === 503) throw new Error("Clé API Claude manquante dans Cloudflare (ANTHROPIC_API_KEY)")
  if (!res.ok) throw new Error(data.error === 'unauthorized' ? 'Compte non autorisé' : 'Le moteur IA ne répond pas')

  const seen = new Set(Object.values(history).map(e => e.id))
  const rows = []
  for (const row of data.rows || []) {
    const resolved = await Promise.all(
      row.items.map(async i => {
        try {
          const it = await findTitle(i.t, i.y, i.k === 's' ? 'series' : 'movie')
          return it ? { ...it, reason: i.r } : null
        } catch {
          return null
        }
      })
    )
    const uniq = []
    const keys = new Set()
    for (const it of resolved) {
      if (!it || keys.has(it.key) || (it.imdb && seen.has(it.imdb))) continue
      keys.add(it.key)
      uniq.push(it)
    }
    if (uniq.length >= 3) rows.push({ title: row.title, items: uniq })
  }
  if (!rows.length) throw new Error("Claude n'a rien trouvé de nouveau, réessaie dans un instant")
  const reco = { at: Date.now(), rows, basedOn: Object.keys(history).length }
  setState({ reco })
  return reco
}
