export function fmtTime(sec) {
  if (!isFinite(sec) || sec < 0) sec = 0
  const h = Math.floor(sec / 3600)
  const m = Math.floor((sec % 3600) / 60)
  const s = Math.floor(sec % 60)
  const mm = String(m).padStart(h ? 2 : 1, '0')
  const ss = String(s).padStart(2, '0')
  return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`
}

export function fmtRuntime(min) {
  if (!min) return null
  const n = Number(String(min).replace(/\D/g, '')) || 0
  if (!n) return null
  const h = Math.floor(n / 60)
  const m = n % 60
  return h ? `${h} h ${String(m).padStart(2, '0')}` : `${m} min`
}

export function timeAgo(ts) {
  if (!ts) return ''
  const d = (Date.now() - ts) / 1000
  if (d < 60) return "à l'instant"
  if (d < 3600) return `il y a ${Math.floor(d / 60)} min`
  if (d < 86400) return `il y a ${Math.floor(d / 3600)} h`
  const j = Math.floor(d / 86400)
  return j === 1 ? 'hier' : `il y a ${j} j`
}

export function typeLabel(type) {
  return type === 'series' ? 'Série' : 'Film'
}

export function cls(...a) {
  return a.filter(Boolean).join(' ')
}

// Score "match" façon plateforme, à partir des goûts notés.
export function matchScore(item, history) {
  const entries = Object.values(history || {})
  if (!entries.length || !item.genres?.length) return null
  const weights = {}
  for (const e of entries) {
    const w =
      e.rating != null ? (e.rating - 2.5) / 2.5 : e.hooked === 'fort' ? 0.8 : e.hooked === 'non' ? -0.8 : e.status === 'fin' ? 0.4 : 0.1
    for (const g of e.genres || []) weights[g] = (weights[g] || 0) + w
  }
  let score = 0
  for (const g of item.genres) score += weights[g] || 0
  const base = 70 + Math.max(-25, Math.min(28, score * 6)) + (item.vote ? (item.vote - 6.5) * 3 : 0)
  return Math.max(40, Math.min(99, Math.round(base)))
}
