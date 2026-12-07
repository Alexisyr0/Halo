// État d'interface éphémère (feuilles, toasts) — non persisté.
import { useSyncExternalStore } from 'react'

let ui = { picker: null, rating: null, toast: null }
const ls = new Set()
const emit = () => ls.forEach(l => l())

export function useUI(sel) {
  return useSyncExternalStore(
    l => (ls.add(l), () => ls.delete(l)),
    () => sel(ui),
    () => sel(ui)
  )
}

function set(p) {
  ui = { ...ui, ...p }
  emit()
}

// item doit avoir un imdb ; video = { id, season, episode, title } pour les séries
export const openPicker = (item, video = null) => set({ picker: { item, video, at: Date.now() } })
export const closePicker = () => set({ picker: null })

// mode : 'end' (fin), 'drop' (abandon), 'manual'
export const openRating = (item, mode = 'manual', onDone) => set({ rating: { item, mode, onDone } })
export const closeRating = () => set({ rating: null })

let toastTimer
export function toast(message, action) {
  clearTimeout(toastTimer)
  set({ toast: { message, action, id: Date.now() } })
  toastTimer = setTimeout(() => set({ toast: null }), action ? 6000 : 3200)
}
export const clearToast = () => set({ toast: null })
