// Synchronisation Mac ↔ iPhone : historique, notes, Ma liste, recos.
// Stocké dans Cloudflare KV (binding HALO_KV), une clé par compte Stremio.
import { json, verifyUser } from '../../server/lib.js'

function authKeyFrom(request) {
  return request.headers.get('x-stremio-auth') || ''
}

export async function onRequestGet({ request, env }) {
  if (!env.HALO_KV) return json({ error: 'no_kv' }, 503)
  const user = await verifyUser(authKeyFrom(request), env)
  if (!user) return json({ error: 'unauthorized' }, 401)
  const data = await env.HALO_KV.get('user:' + user._id, 'json')
  return json({ data: data || null })
}

export async function onRequestPut({ request, env }) {
  if (!env.HALO_KV) return json({ error: 'no_kv' }, 503)
  const user = await verifyUser(authKeyFrom(request), env)
  if (!user) return json({ error: 'unauthorized' }, 401)
  const text = await request.text()
  if (text.length > 4_000_000) return json({ error: 'too_large' }, 413)
  let data
  try {
    data = JSON.parse(text)
  } catch {
    return json({ error: 'JSON invalide' }, 400)
  }
  await env.HALO_KV.put('user:' + user._id, JSON.stringify(data))
  return json({ ok: true })
}
