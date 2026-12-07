// Métadonnées unifiées : TMDB (français, beaux visuels) si dispo, sinon Cinemeta.
import { CINEMETA, fetchMeta, fetchCatalog } from './stremio.js'

const IMG = 'https://image.tmdb.org/t/p/'
export const img = (path, size = 'w500') => (path ? IMG + size + path : null)

let tmdbState = null // null = inconnu, true/false
const cache = new Map()

async function tmdb(path, params = {}) {
  const qs = new URLSearchParams(params).toString()
  const url = `/api/tmdb/${path}${qs ? '?' + qs : ''}`
  if (cache.has(url)) return cache.get(url)
  const p = fetch(url).then(async r => {
    if (r.status === 503) {
      tmdbState = false
      throw new Error('no_tmdb')
    }
    if (!r.ok) throw new Error('TMDB ' + r.status)
    tmdbState = true
    return r.json()
  })
  cache.set(url, p)
  p.catch(() => cache.delete(url))
  return p
}

export async function hasTmdb() {
  if (tmdbState !== null) return tmdbState
  try {
    await tmdb('configuration')
    return true
  } catch {
    tmdbState = false
    return false
  }
}

export const tmdbGet = tmdb

const GENRES = {}
async function genreMap() {
  if (GENRES.ready) return GENRES
  const [m, t] = await Promise.all([tmdb('genre/movie/list'), tmdb('genre/tv/list')])
  ;[...(m.genres || []), ...(t.genres || [])].forEach(g => (GENRES[g.id] = g.name))
  GENRES.ready = true
  return GENRES
}

export function tmdbType(type) {
  return type === 'series' ? 'tv' : 'movie'
}

export function fromTmdb(r, forcedType) {
  const type = forcedType || (r.media_type === 'tv' ? 'series' : 'movie')
  const date = r.release_date || r.first_air_date || ''
  return {
    key: `tmdb:${type}:${r.id}`,
    id: `tmdb:${type}:${r.id}`,
    tmdbId: r.id,
    imdb: r.imdb_id || null,
    type,
    title: r.title || r.name,
    originalTitle: r.original_title || r.original_name,
    year: date ? Number(date.slice(0, 4)) : null,
    overview: r.overview,
    poster: img(r.poster_path, 'w342'),
    backdrop: img(r.backdrop_path, 'w780'),
    backdropHd: img(r.backdrop_path, 'original'),
    genres: (r.genre_ids || []).map(id => GENRES[id]).filter(Boolean),
    vote: r.vote_average ? Math.round(r.vote_average * 10) / 10 : null,
    popularity: r.popularity
  }
}

export function fromCinemeta(m) {
  const year = m.releaseInfo ? Number(String(m.releaseInfo).slice(0, 4)) : m.year || null
  const tt = m.imdb_id || (String(m.id).startsWith('tt') ? m.id : null)
  return {
    key: `${m.type}:${m.id}`,
    id: m.id,
    imdb: tt,
    tmdbId: m.moviedb_id || null,
    type: m.type,
    title: m.name,
    year,
    overview: m.description,
    poster: m.poster,
    backdrop: m.background || (tt ? `https://images.metahub.space/background/medium/${tt}/img` : null),
    backdropHd: m.background,
    logo: m.logo || (tt ? `https://images.metahub.space/logo/medium/${tt}/img` : null),
    genres: m.genres || m.genre || [],
    vote: m.imdbRating ? Number(m.imdbRating) : null,
    runtime: m.runtime
  }
}

export async function tmdbList(path, params = {}, forcedType) {
  await genreMap()
  const data = await tmdb(path, params)
  return (data.results || []).filter(r => r.poster_path || r.backdrop_path).map(r => fromTmdb(r, forcedType))
}

function pickLogo(images) {
  const logos = images?.logos || []
  const fr = logos.find(l => l.iso_639_1 === 'fr')
  const en = logos.find(l => l.iso_639_1 === 'en')
  const any = logos[0]
  const l = fr || en || any
  return l ? img(l.file_path, 'w500') : null
}

function pickTrailer(videos) {
  const list = videos?.results || []
  const v =
    list.find(x => x.site === 'YouTube' && x.type === 'Trailer' && x.iso_639_1 === 'fr') ||
    list.find(x => x.site === 'YouTube' && x.type === 'Trailer') ||
    list.find(x => x.site === 'YouTube')
  return v ? v.key : null
}

// Résout un id TMDB depuis un id IMDb.
async function tmdbFromImdb(tt, type) {
  const data = await tmdb('find/' + tt, { external_source: 'imdb_id' })
  const r = type === 'series' ? data.tv_results?.[0] : data.movie_results?.[0]
  return r ? r.id : null
}

export async function resolveImdb(item) {
  if (item.imdb) return item.imdb
  if (!item.tmdbId) return null
  const ext = await tmdb(`${tmdbType(item.type)}/${item.tmdbId}/external_ids`)
  return ext.imdb_id || null
}

// Détails complets d'un titre (id = "tt…" ou "tmdb:type:123").
export async function getDetails(type, id) {
  const useTmdb = await hasTmdb()
  let tmdbId = null
  let imdb = id.startsWith('tt') ? id : null
  if (id.startsWith('tmdb:')) tmdbId = Number(id.split(':')[2])

  if (useTmdb) {
    if (!tmdbId && imdb) tmdbId = await tmdbFromImdb(imdb, type).catch(() => null)
    if (tmdbId) {
      await genreMap()
      const t = tmdbType(type)
      const d = await tmdb(`${t}/${tmdbId}`, {
        append_to_response: 'external_ids,images,videos,credits,recommendations,similar,release_dates,content_ratings',
        include_image_language: 'fr,en,null',
        include_video_language: 'fr,en'
      })
      imdb = imdb || d.external_ids?.imdb_id || d.imdb_id || null
      const date = d.release_date || d.first_air_date || ''
      const recos = [...(d.recommendations?.results || []), ...(d.similar?.results || [])]
      const seen = new Set()
      const similar = recos
        .filter(r => r.poster_path && !seen.has(r.id) && seen.add(r.id))
        .slice(0, 18)
        .map(r => fromTmdb(r, type))
      let cert = null
      if (type === 'movie') {
        const fr = d.release_dates?.results?.find(x => x.iso_3166_1 === 'FR')
        cert = fr?.release_dates?.find(x => x.certification)?.certification || null
      } else {
        cert = d.content_ratings?.results?.find(x => x.iso_3166_1 === 'FR')?.rating || null
      }
      const item = {
        key: imdb ? `${type}:${imdb}` : `tmdb:${type}:${tmdbId}`,
        id: imdb || `tmdb:${type}:${tmdbId}`,
        imdb,
        tmdbId,
        type,
        title: d.title || d.name,
        originalTitle: d.original_title || d.original_name,
        year: date ? Number(date.slice(0, 4)) : null,
        overview: d.overview,
        tagline: d.tagline,
        poster: img(d.poster_path, 'w500'),
        backdrop: img(d.backdrop_path, 'w1280'),
        backdropHd: img(d.backdrop_path, 'original'),
        logo: pickLogo(d.images),
        genres: (d.genres || []).map(g => g.name),
        vote: d.vote_average ? Math.round(d.vote_average * 10) / 10 : null,
        runtime: d.runtime || d.episode_run_time?.[0] || null,
        cert,
        trailer: pickTrailer(d.videos),
        cast: (d.credits?.cast || []).slice(0, 12).map(c => ({ name: c.name, role: c.character, photo: img(c.profile_path, 'w185') })),
        creators: (d.created_by || []).map(c => c.name).concat(
          (d.credits?.crew || []).filter(c => c.job === 'Director').map(c => c.name)
        ),
        seasons: (d.seasons || [])
          .filter(s => s.season_number > 0 && s.episode_count > 0)
          .map(s => ({ season: s.season_number, name: s.name, count: s.episode_count, poster: img(s.poster_path, 'w342') })),
        status: d.status,
        similar,
        source: 'tmdb'
      }
      return item
    }
  }

  // Repli : Cinemeta (anglais)
  if (!imdb) throw new Error('Titre introuvable')
  const m = await fetchMeta(CINEMETA, type, imdb)
  if (!m) throw new Error('Titre introuvable')
  const base = fromCinemeta(m)
  const videos = (m.videos || [])
    .filter(v => v.season > 0)
    .map(v => ({
      id: v.id,
      season: v.season,
      episode: v.episode || v.number,
      title: v.name || v.title || `Épisode ${v.episode}`,
      overview: v.overview || v.description,
      thumbnail: v.thumbnail,
      released: v.released
    }))
  const seasonsMap = {}
  videos.forEach(v => (seasonsMap[v.season] = (seasonsMap[v.season] || 0) + 1))
  return {
    ...base,
    key: `${type}:${imdb}`,
    id: imdb,
    cast: (m.cast || []).slice(0, 12).map(n => ({ name: n })),
    creators: m.director || [],
    seasons: Object.keys(seasonsMap)
      .map(Number)
      .sort((a, b) => a - b)
      .map(s => ({ season: s, name: `Saison ${s}`, count: seasonsMap[s] })),
    videosAll: videos,
    trailer: m.trailers?.[0]?.source || null,
    similar: [],
    source: 'cinemeta'
  }
}

// Épisodes d'une saison.
export async function getSeason(item, season) {
  if (item.source === 'tmdb' && item.tmdbId) {
    const d = await tmdb(`tv/${item.tmdbId}/season/${season}`)
    return (d.episodes || []).map(e => ({
      id: `${item.imdb}:${season}:${e.episode_number}`,
      season,
      episode: e.episode_number,
      title: e.name,
      overview: e.overview,
      thumbnail: img(e.still_path, 'w300'),
      released: e.air_date,
      runtime: e.runtime
    }))
  }
  return (item.videosAll || []).filter(v => v.season === season).sort((a, b) => a.episode - b.episode)
}

// Recherche un titre (utilisé pour résoudre les recos IA).
export async function findTitle(title, year, type) {
  if (await hasTmdb()) {
    await genreMap()
    const t = tmdbType(type)
    const params = { query: title, include_adult: 'false' }
    if (year) params[t === 'movie' ? 'primary_release_year' : 'first_air_date_year'] = year
    let data = await tmdb(`search/${t}`, params)
    if (!data.results?.length && year) data = await tmdb(`search/${t}`, { query: title })
    const norm = v => String(v || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '')
    const want = norm(title)
    const list = (data.results || []).filter(x => x.poster_path)
    const r = list.find(x => norm(x.original_title || x.original_name) === want || norm(x.title || x.name) === want) || list[0]
    return r ? fromTmdb(r, type) : null
  }
  const metas = await fetchCatalog(CINEMETA, type, 'top', { search: title })
  const m = metas.find(x => !year || Number(String(x.releaseInfo).slice(0, 4)) === year) || metas[0]
  return m ? fromCinemeta(m) : null
}

export async function searchAll(query) {
  if (await hasTmdb()) {
    await genreMap()
    const data = await tmdb('search/multi', { query, include_adult: 'false' })
    return (data.results || [])
      .filter(r => (r.media_type === 'movie' || r.media_type === 'tv') && r.poster_path)
      .map(r => fromTmdb(r))
  }
  const [m, s] = await Promise.all([
    fetchCatalog(CINEMETA, 'movie', 'top', { search: query }).catch(() => []),
    fetchCatalog(CINEMETA, 'series', 'top', { search: query }).catch(() => [])
  ])
  return [...m, ...s].map(fromCinemeta)
}
