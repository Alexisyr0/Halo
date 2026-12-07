// Compte Stremio + protocole ouvert des addons Stremio.
import { getState, setState } from './store.js'

const STREMIO_API = 'https://api.strem.io/api/'

async function parse(res) {
  const text = await res.text()
  try {
    return JSON.parse(text)
  } catch {
    throw new Error(`Réponse inattendue (${res.status})`)
  }
}

// Appel direct à l'API Stremio depuis le navigateur ; repli sur le proxy Cloudflare.
async function api(method, body) {
  let data
  try {
    const res = await fetch(STREMIO_API + method, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body)
    })
    data = await parse(res)
  } catch {
    const res = await fetch('/api/stremio/' + method, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body)
    })
    data = await parse(res)
  }
  if (data.error) {
    const e = data.error
    const msg = typeof e === 'string' ? e : e.message || e.code || 'Erreur Stremio'
    throw new Error(msg)
  }
  return data.result
}

export async function login(email, password) {
  const result = await api('login', { type: 'Login', email, password, facebook: false })
  if (!result?.authKey) throw new Error('Stremio n\u2019a pas renvoyé de session')
  setState({ auth: { authKey: result.authKey, user: { _id: result.user?._id, email: result.user?.email } } }, { sync: false })
  await refreshAddons()
  return result
}

export async function loginWithKey(authKey) {
  const user = await api('getUser', { type: 'GetUser', authKey })
  if (!user?._id) throw new Error('Clé invalide')
  setState({ auth: { authKey, user: { _id: user._id, email: user.email } } }, { sync: false })
  await refreshAddons()
}

export async function refreshAddons() {
  const authKey = getState().auth?.authKey
  if (!authKey) return []
  const result = await api('addonCollectionGet', { type: 'AddonCollectionGet', authKey, update: true })
  const addons = (result?.addons || []).filter(a => a.transportUrl && a.manifest)
  setState({ addons }, { sync: false })
  return addons
}

export const CINEMETA = {
  transportUrl: 'https://v3-cinemeta.strem.io/manifest.json',
  manifest: {
    id: 'com.linvo.cinemeta',
    name: 'Cinemeta',
    resources: ['catalog', 'meta', 'addon_catalog'],
    types: ['movie', 'series'],
    catalogs: [
      { type: 'movie', id: 'top', name: 'Populaire', extra: [{ name: 'search' }, { name: 'skip' }] },
      { type: 'series', id: 'top', name: 'Populaire', extra: [{ name: 'search' }, { name: 'skip' }] }
    ]
  }
}

export function activeAddons() {
  const { addons, disabledAddons } = getState()
  const list = addons.length ? addons : [CINEMETA]
  return list.filter(a => !disabledAddons.includes(a.manifest.id))
}

export function baseUrl(addon) {
  return addon.transportUrl.replace(/\/manifest\.json$/, '')
}

function resourceInfo(addon, name) {
  const m = addon.manifest
  for (const r of m.resources || []) {
    if (r === name) return { types: m.types || [], idPrefixes: m.idPrefixes }
    if (r && typeof r === 'object' && r.name === name) {
      return { types: r.types || m.types || [], idPrefixes: r.idPrefixes || m.idPrefixes }
    }
  }
  return null
}

export function supports(addon, resource, type, id) {
  const info = resourceInfo(addon, resource)
  if (!info) return false
  if (type && info.types.length && !info.types.includes(type)) return false
  if (id && info.idPrefixes && info.idPrefixes.length && !info.idPrefixes.some(p => id.startsWith(p))) return false
  return true
}

async function getJSON(url, timeout = 15000) {
  const ctrl = new AbortController()
  const t = setTimeout(() => ctrl.abort(), timeout)
  try {
    const res = await fetch(url, { signal: ctrl.signal })
    if (!res.ok) throw new Error('HTTP ' + res.status)
    return await res.json()
  } finally {
    clearTimeout(t)
  }
}

export async function fetchCatalog(addon, type, id, extra = {}) {
  const parts = Object.entries(extra)
    .filter(([, v]) => v !== undefined && v !== '')
    .map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
  const suffix = parts.length ? '/' + parts.join('&') : ''
  const data = await getJSON(`${baseUrl(addon)}/catalog/${type}/${encodeURIComponent(id)}${suffix}.json`)
  return data.metas || []
}

export async function fetchMeta(addon, type, id) {
  const data = await getJSON(`${baseUrl(addon)}/meta/${type}/${encodeURIComponent(id)}.json`)
  return data.meta || null
}

// Interroge tous les addons de flux en parallèle ; onBatch est appelé à chaque réponse.
export function fetchStreams(type, videoId, onBatch) {
  const addons = activeAddons().filter(a => supports(a, 'stream', type, videoId))
  let pending = addons.length
  if (!pending) onBatch(null, [], true)
  addons.forEach(addon => {
    getJSON(`${baseUrl(addon)}/stream/${type}/${encodeURIComponent(videoId)}.json`, 25000)
      .then(d => onBatch(addon, d.streams || [], --pending === 0))
      .catch(() => onBatch(addon, [], --pending === 0))
  })
  return addons.length
}

export async function fetchSubtitles(type, videoId) {
  const addons = activeAddons().filter(a => supports(a, 'subtitles', type, videoId))
  const results = await Promise.allSettled(
    addons.map(a => getJSON(`${baseUrl(a)}/subtitles/${type}/${encodeURIComponent(videoId)}.json`, 12000))
  )
  return results.flatMap(r => (r.status === 'fulfilled' ? r.value.subtitles || [] : []))
}

// Catalogues "simples" (sans filtre obligatoire) à afficher en rangées.
export function homeCatalogs({ skipCinemeta = false, type } = {}) {
  const out = []
  for (const addon of activeAddons()) {
    if (skipCinemeta && addon.manifest.id === 'com.linvo.cinemeta') continue
    for (const c of addon.manifest.catalogs || []) {
      if (type && c.type !== type) continue
      if (c.type !== 'movie' && c.type !== 'series') continue
      const required = (c.extra || []).some(e => e.isRequired) || (c.extraRequired || []).length
      if (required) continue
      out.push({ addon, catalog: c })
    }
  }
  return out
}

export function searchCatalogs(type) {
  const out = []
  for (const addon of activeAddons()) {
    for (const c of addon.manifest.catalogs || []) {
      if (type && c.type !== type) continue
      const hasSearch = (c.extra || []).some(e => e.name === 'search') || (c.extraSupported || []).includes('search')
      if (hasSearch) out.push({ addon, catalog: c })
    }
  }
  return out
}
