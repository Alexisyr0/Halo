// Proxy TMDB : la clé reste côté Cloudflare (variable TMDB_KEY).
// Accepte une clé API v3 (32 caractères) ou un jeton de lecture v4 (Bearer).
import { json } from '../../../server/lib.js'

export async function onRequestGet({ params, request, env }) {
  const key = env.TMDB_KEY
  if (!key) return json({ error: 'no_tmdb_key' }, 503)

  const parts = Array.isArray(params.path) ? params.path : [params.path].filter(Boolean)
  const path = parts.join('/')
  if (!/^[a-z0-9_\/-]+$/i.test(path)) return json({ error: 'Chemin invalide' }, 400)

  const incoming = new URL(request.url)
  const url = new URL('https://api.themoviedb.org/3/' + path)
  incoming.searchParams.forEach((v, k) => {
    if (k !== 'api_key') url.searchParams.set(k, v)
  })
  if (!url.searchParams.has('language')) url.searchParams.set('language', 'fr-FR')

  const headers = { accept: 'application/json' }
  if (key.length > 40) headers.authorization = 'Bearer ' + key
  else url.searchParams.set('api_key', key)

  const res = await fetch(url.toString(), {
    headers,
    cf: { cacheTtl: 3600, cacheEverything: true }
  })
  const body = await res.text()
  return new Response(body, {
    status: res.status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': res.ok ? 'public, max-age=1800' : 'no-store'
    }
  })
}
