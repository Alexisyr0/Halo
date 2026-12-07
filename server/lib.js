// Helpers partagés par les Pages Functions de Halo.

export function json(data, status = 200, extra = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', ...extra }
  })
}

const STREMIO_API = 'https://api.strem.io/api/'

export async function stremioCall(method, body) {
  const res = await fetch(STREMIO_API + method, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      accept: 'application/json',
      'user-agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15',
      origin: 'https://web.stremio.com',
      referer: 'https://web.stremio.com/'
    },
    body: JSON.stringify(body)
  })
  const text = await res.text()
  try {
    return JSON.parse(text)
  } catch {
    return { error: { message: `API Stremio : réponse ${res.status}` } }
  }
}

// Vérifie une clé de session Stremio et renvoie l'utilisateur (ou null).
// Si ALLOWED_EMAILS est défini (liste séparée par des virgules), seuls ces comptes passent.
export async function verifyUser(authKey, env) {
  if (!authKey || typeof authKey !== 'string') return null
  try {
    const data = await stremioCall('getUser', { type: 'GetUser', authKey })
    const user = data && data.result
    if (!user || !user._id) return null
    const allowed = (env.ALLOWED_EMAILS || '')
      .split(',')
      .map(s => s.trim().toLowerCase())
      .filter(Boolean)
    if (allowed.length && !allowed.includes(String(user.email || '').toLowerCase())) return null
    return user
  } catch {
    return null
  }
}
