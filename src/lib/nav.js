import { useNavigate, useLocation } from 'react-router-dom'
import { useCallback } from 'react'
import { getEntry } from './store.js'
import { resolveImdb } from './meta.js'
import { openPicker, toast } from './ui.js'

export function titlePath(item) {
  return `/title/${item.type}/${encodeURIComponent(item.imdb || item.id)}`
}

export function useOpenTitle() {
  const navigate = useNavigate()
  const location = useLocation()
  return useCallback(
    item => {
      const background = location.state?.background || location
      navigate(titlePath(item), { state: { background, preview: item } })
    },
    [navigate, location]
  )
}

// Lecture rapide depuis une carte : film -> sources ; série -> reprise ou fiche.
export function useQuickPlay() {
  const openTitle = useOpenTitle()
  return useCallback(
    async item => {
      try {
        const imdb = item.imdb || (await resolveImdb(item))
        if (!imdb) return toast('Impossible de trouver ce titre dans tes addons')
        const full = { ...item, imdb }
        if (item.type === 'series') {
          const e = getEntry('series', imdb)
          const ep = e?.nextUp || e?.lastEpisode
          if (ep) return openPicker(full, ep)
          return openTitle(full)
        }
        openPicker(full)
      } catch {
        toast('Impossible de lancer la lecture')
      }
    },
    [openTitle]
  )
}
