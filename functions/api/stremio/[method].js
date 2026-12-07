// Proxy vers l'API officielle Stremio (connexion, utilisateur, addons installés).
import { json, stremioCall } from '../../../server/lib.js'

const ALLOWED = new Set(['login', 'logout', 'getUser', 'addonCollectionGet'])

export async function onRequestPost({ params, request }) {
  const method = params.method
  if (!ALLOWED.has(method)) return json({ error: 'Méthode non autorisée' }, 400)
  let body
  try {
    body = await request.json()
  } catch {
    return json({ error: 'JSON invalide' }, 400)
  }
  try {
    const data = await stremioCall(method, body)
    return json(data)
  } catch (e) {
    return json({ error: 'API Stremio injoignable' }, 502)
  }
}
