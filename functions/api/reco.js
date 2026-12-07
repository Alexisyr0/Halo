// Recommandations IA par Claude (API Anthropic).
// Reçoit un profil compact (titres vus, notes, accroche) et renvoie des rangées thématiques.
import { json, verifyUser } from '../../server/lib.js'

const SYSTEM = `Tu es le moteur de recommandation de Halo, une app de films et séries pour un utilisateur francophone.
Tu reçois son historique compact :
- t = titre, y = année, k = "f" (film) ou "s" (série)
- s = statut : "fin" (terminé), "abd" (abandonné), "enc" (en cours)
- n = note sur 5 (peut manquer), h = accroche : "fort", "moyen", "non"
- g = genres

Règles :
- Pondère fortement les titres terminés ET bien notés ou très accrochés : propose des œuvres du même univers (même franchise, spin-off, même créateur ou réalisateur, ambiance, thèmes et rythme proches).
- Évite ce qui ressemble aux titres abandonnés ou notés 1-2/5.
- Ne propose JAMAIS un titre déjà présent dans l'historique ou la liste "exclure".
- Mélange valeurs sûres et pépites moins connues ; films et séries selon ses habitudes.
- Utilise le titre original exact (anglais si l'œuvre est anglophone) pour qu'on puisse le retrouver dans une base de données, et l'année de sortie exacte.
- "r" = une raison très courte en français (max 12 mots), concrète, qui cite un titre de son historique quand c'est pertinent.

Réponds UNIQUEMENT avec du JSON valide, sans texte autour, au format :
{"rows":[{"title":"Titre de rangée accrocheur en français","items":[{"t":"Title","y":2021,"k":"f","r":"raison"}]}]}
Fais 4 rangées de 8 titres. Une rangée doit s'appeler "Dans l'univers de <titre préféré>" si un titre aimé s'y prête.`

export async function onRequestPost({ request, env }) {
  if (!env.ANTHROPIC_API_KEY) return json({ error: 'no_anthropic_key' }, 503)

  let body
  try {
    body = await request.json()
  } catch {
    return json({ error: 'JSON invalide' }, 400)
  }
  const user = await verifyUser(body.authKey, env)
  if (!user) return json({ error: 'unauthorized' }, 401)

  const profile = body.profile || {}
  const history = Array.isArray(profile.history) ? profile.history.slice(0, 60) : []
  const exclude = Array.isArray(profile.exclude) ? profile.exclude.slice(0, 200) : []
  const hint = typeof profile.hint === 'string' ? profile.hint.slice(0, 200) : ''

  const userMsg =
    'Historique : ' + JSON.stringify(history) +
    '\nExclure aussi : ' + JSON.stringify(exclude) +
    (hint ? '\nEnvie du moment : ' + hint : '') +
    (history.length === 0 ? "\nPas encore d'historique : propose des incontournables récents et variés." : '')

  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-api-key': env.ANTHROPIC_API_KEY,
      'anthropic-version': '2023-06-01'
    },
    body: JSON.stringify({
      model: env.CLAUDE_MODEL || 'claude-haiku-5-5',
      max_tokens: 2000,
      system: SYSTEM,
      messages: [{ role: 'user', content: userMsg }]
    })
  })

  if (!res.ok) {
    const detail = await res.text()
    return json({ error: 'anthropic_error', status: res.status, detail: detail.slice(0, 400) }, 502)
  }

  const data = await res.json()
  const text = (data.content || []).filter(b => b.type === 'text').map(b => b.text).join('')
  const start = text.indexOf('{')
  const end = text.lastIndexOf('}')
  try {
    const parsed = JSON.parse(text.slice(start, end + 1))
    const rows = (parsed.rows || [])
      .filter(r => r && r.title && Array.isArray(r.items))
      .map(r => ({
        title: String(r.title).slice(0, 80),
        items: r.items
          .filter(i => i && i.t)
          .slice(0, 12)
          .map(i => ({
            t: String(i.t),
            y: Number(i.y) || null,
            k: i.k === 's' ? 's' : 'f',
            r: String(i.r || '').slice(0, 120)
          }))
      }))
    return json({ rows, usage: data.usage || null })
  } catch {
    return json({ error: 'parse_error' }, 502)
  }
}
