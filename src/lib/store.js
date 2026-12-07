// État global minimaliste + persistance locale + synchronisation cloud (Cloudflare KV).
import { useSyncExternalStore } from 'react'

const KEY = 'halo.v1'
const SYNCED = ['history', 'list', 'reco', 'disabledAddons', 'settings']

const defaults = {
  auth: null, // { authKey, user: { _id, email } }
  addons: [], // [{ transportUrl, manifest }]
  disabledAddons: [],
  history: {}, // clé "type:tt…" -> entrée de suivi
  list: [], // éléments de Ma liste
  reco: null, // { at, rows }
  settings: { autoplayNext: true, subtitleLang: 'fre', hint: '' },
  updatedAt: 0
}

function load() {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return { ...defaults }
    const data = JSON.parse(raw)
    return { ...defaults, ...data, settings: { ...defaults.settings, ...(data.settings || {}) } }
  } catch {
    return { ...defaults }
  }
}

let state = load()
const listeners = new Set()
let saveTimer = null
let pushTimer = null

function persist() {
  clearTimeout(saveTimer)
  saveTimer = setTimeout(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(state))
    } catch {}
  }, 150)
}

export function getState() {
  return state
}

export function setState(patch, { sync = true } = {}) {
  const next = typeof patch === 'function' ? patch(state) : patch
  if (!next) return
  const touchesSynced = SYNCED.some(k => k in next)
  state = { ...state, ...next }
  if (sync && touchesSynced) {
    state.updatedAt = Date.now()
    schedulePush()
  }
  persist()
  listeners.forEach(l => l())
}

export function subscribe(l) {
  listeners.add(l)
  return () => listeners.delete(l)
}

export function useStore(selector) {
  return useSyncExternalStore(subscribe, () => selector(state), () => selector(state))
}

// ---------- Synchronisation ----------

export const syncStatus = { enabled: null, last: 0, error: null }

function payload() {
  const out = { updatedAt: state.updatedAt }
  SYNCED.forEach(k => (out[k] = state[k]))
  return out
}

function schedulePush() {
  if (!state.auth?.authKey || syncStatus.enabled === false) return
  clearTimeout(pushTimer)
  pushTimer = setTimeout(pushNow, 2500)
}

export async function pushNow() {
  if (!state.auth?.authKey) return
  try {
    const res = await fetch('/api/sync', {
      method: 'PUT',
      headers: { 'content-type': 'application/json', 'x-stremio-auth': state.auth.authKey },
      body: JSON.stringify(payload())
    })
    if (res.status === 503) syncStatus.enabled = false
    else if (res.ok) {
      syncStatus.enabled = true
      syncStatus.last = Date.now()
      syncStatus.error = null
    }
  } catch (e) {
    syncStatus.error = String(e)
  }
}

function mergeHistory(local = {}, remote = {}) {
  const out = { ...local }
  for (const [k, r] of Object.entries(remote)) {
    const l = out[k]
    if (!l || (r.updatedAt || 0) > (l.updatedAt || 0)) out[k] = r
  }
  return out
}

export async function pullSync() {
  if (!state.auth?.authKey) return
  try {
    const res = await fetch('/api/sync', { headers: { 'x-stremio-auth': state.auth.authKey } })
    if (res.status === 503 || res.status === 404) {
      syncStatus.enabled = false
      return
    }
    if (!res.ok) return
    syncStatus.enabled = true
    const { data } = await res.json()
    if (!data) {
      pushNow()
      return
    }
    const remoteNewer = (data.updatedAt || 0) > (state.updatedAt || 0)
    setState(
      s => ({
        history: mergeHistory(s.history, data.history),
        list: remoteNewer ? data.list || [] : s.list,
        reco: remoteNewer ? data.reco || s.reco : s.reco,
        disabledAddons: remoteNewer ? data.disabledAddons || [] : s.disabledAddons,
        settings: remoteNewer ? { ...s.settings, ...(data.settings || {}) } : s.settings
      }),
      { sync: false }
    )
    syncStatus.last = Date.now()
    if (!remoteNewer) pushNow()
  } catch (e) {
    syncStatus.error = String(e)
  }
}

// ---------- Suivi de visionnage ----------

export function histKey(type, id) {
  return `${type}:${id}`
}

export function getEntry(type, id) {
  return state.history[histKey(type, id)]
}

export function upsertEntry(item, patch) {
  const key = histKey(item.type, item.imdb)
  setState(s => {
    const prev = s.history[key] || {
      id: item.imdb,
      type: item.type,
      startedAt: Date.now(),
      status: 'enc',
      episodes: {}
    }
    const base = {
      title: item.title,
      year: item.year,
      poster: item.poster,
      backdrop: item.backdrop,
      logo: item.logo,
      genres: (item.genres || []).slice(0, 4),
      tmdbId: item.tmdbId || prev.tmdbId || null
    }
    const next = { ...prev, ...base, ...(typeof patch === 'function' ? patch(prev) : patch), updatedAt: Date.now() }
    return { history: { ...s.history, [key]: next } }
  })
}

export function removeEntry(type, id) {
  setState(s => {
    const h = { ...s.history }
    delete h[histKey(type, id)]
    return { history: h }
  })
}

// ---------- Ma liste ----------

export function inList(item) {
  return state.list.some(x => x.key === item.key || (item.imdb && x.imdb === item.imdb))
}

export function toggleList(item) {
  setState(s => {
    const exists = s.list.some(x => x.key === item.key || (item.imdb && x.imdb === item.imdb))
    if (exists) return { list: s.list.filter(x => !(x.key === item.key || (item.imdb && x.imdb === item.imdb))) }
    const slim = {
      key: item.key,
      id: item.id,
      imdb: item.imdb,
      tmdbId: item.tmdbId,
      type: item.type,
      title: item.title,
      year: item.year,
      poster: item.poster,
      backdrop: item.backdrop,
      addedAt: Date.now()
    }
    return { list: [slim, ...s.list] }
  })
}

export function logout() {
  setState({ ...defaults, history: {}, list: [], reco: null }, { sync: false })
  try {
    localStorage.removeItem(KEY)
  } catch {}
}
