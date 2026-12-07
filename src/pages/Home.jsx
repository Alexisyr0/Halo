import { useCallback, useEffect, useMemo, useState } from 'react'
import Hero from '../components/Hero.jsx'
import Row, { Card } from '../components/Row.jsx'
import { Refresh, Sparkle } from '../components/Icons.jsx'
import { hasTmdb, tmdbList, tmdbType, fromCinemeta } from '../lib/meta.js'
import { homeCatalogs, fetchCatalog } from '../lib/stremio.js'
import { useStore } from '../lib/store.js'
import { refreshReco } from '../lib/reco.js'
import { useQuickPlay } from '../lib/nav.js'
import { toast } from '../lib/ui.js'
import { timeAgo } from '../lib/util.js'

const GENRES_MOVIE = [
  { id: 28, name: 'Action' },
  { id: 878, name: 'Science-fiction' },
  { id: 53, name: 'Thrillers' },
  { id: 35, name: 'Comédies' },
  { id: 18, name: 'Drames' },
  { id: 16, name: 'Animation' },
  { id: 27, name: 'Horreur' },
  { id: 99, name: 'Documentaires' }
]
const GENRES_TV = [
  { id: 10759, name: 'Action & aventure' },
  { id: 10765, name: 'Science-fiction & fantastique' },
  { id: 80, name: 'Crime' },
  { id: 18, name: 'Drames' },
  { id: 35, name: 'Comédies' },
  { id: 9648, name: 'Mystère' },
  { id: 16, name: 'Animation' },
  { id: 99, name: 'Documentaires' }
]

function entryToItem(e) {
  return {
    key: `${e.type}:${e.id}`,
    id: e.id,
    imdb: e.id,
    tmdbId: e.tmdbId,
    type: e.type,
    title: e.title,
    year: e.year,
    poster: e.poster,
    backdrop: e.backdrop,
    logo: e.logo,
    genres: e.genres
  }
}

export default function Home({ kind = 'all' }) {
  const [tmdbOn, setTmdbOn] = useState(null)
  const addons = useStore(s => s.addons)
  const disabled = useStore(s => s.disabledAddons)
  const history = useStore(s => s.history)
  const reco = useStore(s => s.reco)
  const auth = useStore(s => s.auth)
  const quickPlay = useQuickPlay()

  useEffect(() => {
    hasTmdb().then(setTmdbOn)
  }, [])

  const typeOk = useCallback(t => kind === 'all' || t === kind, [kind])

  const heroLoad = useCallback(async () => {
    if (tmdbOn) {
      const path = kind === 'movie' ? 'trending/movie/week' : kind === 'series' ? 'trending/tv/week' : 'trending/all/week'
      return tmdbList(path, {}, kind === 'all' ? undefined : kind)
    }
    const type = kind === 'series' ? 'series' : 'movie'
    const metas = await fetchCatalog(homeCatalogs({ type }).find(c => c.addon.manifest.id === 'com.linvo.cinemeta')?.addon || homeCatalogs({ type })[0].addon, type, 'top')
    return metas.map(fromCinemeta)
  }, [tmdbOn, kind])

  // Reprendre
  const continueItems = useMemo(() => {
    return Object.values(history)
      .filter(e => typeOk(e.type))
      .filter(e => (e.status === 'enc' && (e.progress > 20 || e.nextUp)) || (e.type === 'series' && e.nextUp && e.status !== 'abd' && e.status !== 'fin'))
      .sort((a, b) => (b.lastWatched || 0) - (a.lastWatched || 0))
      .slice(0, 20)
  }, [history, typeOk])

  // "Parce que tu as aimé…"
  const liked = useMemo(() => {
    return Object.values(history)
      .filter(e => typeOk(e.type) && e.tmdbId && ((e.rating || 0) >= 4 || e.hooked === 'fort'))
      .sort((a, b) => (b.rating || 0) - (a.rating || 0) || (b.updatedAt || 0) - (a.updatedAt || 0))
      .slice(0, 3)
  }, [history, typeOk])

  const rows = useMemo(() => {
    if (tmdbOn === null) return []
    const out = []
    if (tmdbOn) {
      const seenIds = new Set(Object.values(history).map(e => e.tmdbId))
      liked.forEach(e => {
        out.push({
          key: 'like-' + e.id,
          title: `Parce que tu as aimé ${e.title}`,
          load: () => tmdbList(`${tmdbType(e.type)}/${e.tmdbId}/recommendations`, {}, e.type).then(l => l.filter(i => !seenIds.has(i.tmdbId)))
        })
      })
      if (kind !== 'series') {
        out.push({ key: 'top10m', title: 'Top 10 des films aujourd’hui', variant: 'top10', load: () => tmdbList('trending/movie/day', {}, 'movie').then(l => l.slice(0, 10)) })
      }
      if (kind !== 'movie') {
        out.push({ key: 'top10s', title: 'Top 10 des séries aujourd’hui', variant: 'top10', load: () => tmdbList('trending/tv/day', {}, 'series').then(l => l.slice(0, 10)) })
      }
      if (kind !== 'movie') out.push({ key: 'popS', title: 'Séries populaires', load: () => tmdbList('tv/popular', {}, 'series') })
      if (kind !== 'series') out.push({ key: 'nowM', title: 'Nouveautés films', load: () => tmdbList('movie/now_playing', { region: 'FR' }, 'movie') })
      if (kind !== 'series') out.push({ key: 'popM', title: 'Films populaires', variant: 'poster', load: () => tmdbList('movie/popular', {}, 'movie') })
      if (kind !== 'movie') out.push({ key: 'topS', title: 'Séries acclamées', variant: 'poster', load: () => tmdbList('tv/top_rated', {}, 'series') })
      if (kind !== 'series') out.push({ key: 'topM', title: 'Les films les mieux notés', load: () => tmdbList('movie/top_rated', {}, 'movie') })
      const genres = kind === 'series' ? GENRES_TV.map(g => ({ ...g, t: 'tv' })) : kind === 'movie' ? GENRES_MOVIE.map(g => ({ ...g, t: 'movie' })) : [
        ...GENRES_TV.slice(0, 3).map(g => ({ ...g, t: 'tv' })),
        ...GENRES_MOVIE.slice(0, 4).map(g => ({ ...g, t: 'movie' }))
      ]
      genres.forEach(g => {
        const type = g.t === 'tv' ? 'series' : 'movie'
        out.push({
          key: `g-${g.t}-${g.id}`,
          title: kind === 'all' ? `${g.name} · ${type === 'series' ? 'séries' : 'films'}` : g.name,
          load: () => tmdbList(`discover/${g.t}`, { with_genres: g.id, sort_by: 'popularity.desc', 'vote_count.gte': 200 }, type)
        })
      })
    }
    // Catalogues de tes addons Stremio
    homeCatalogs({ skipCinemeta: tmdbOn, type: kind === 'all' ? undefined : kind })
      .slice(0, 10)
      .forEach(({ addon, catalog }) => {
        out.push({
          key: `cat-${addon.manifest.id}-${catalog.type}-${catalog.id}`,
          title: `${catalog.name || catalog.id} · ${catalog.type === 'series' ? 'Séries' : 'Films'}`,
          sub: addon.manifest.name,
          variant: 'poster',
          load: () => fetchCatalog(addon, catalog.type, catalog.id).then(m => m.map(fromCinemeta))
        })
      })
    return out
  }, [tmdbOn, kind, liked, addons, disabled])

  return (
    <main>
      {tmdbOn === null ? <section className="hero skeleton" /> : <Hero load={heroLoad} kicker={kind === 'series' ? 'Série à la une' : kind === 'movie' ? 'Film à la une' : 'À la une cette semaine'} />}
      <div className="rows">
        {continueItems.length > 0 && (
          <Row
            title="Reprendre"
            items={continueItems}
            render={e => {
              const ep = e.type === 'series' ? e.nextUp || e.lastEpisode : null
              const st = ep ? e.episodes?.[`${ep.season}:${ep.episode}`] : null
              const prog = e.type === 'series' ? (e.nextUp ? null : st?.d ? st.t / st.d : null) : e.duration ? e.progress / e.duration : null
              return (
                <Card
                  key={e.type + e.id}
                  item={entryToItem(e)}
                  progress={prog ?? (e.nextUp ? 0 : null)}
                  episode={ep ? `${e.nextUp ? 'À suivre · ' : ''}S${ep.season}:É${ep.episode}` : null}
                  onClick={quickPlay}
                />
              )
            }}
          />
        )}

        {auth?.authKey && <RecoRows reco={reco} kind={kind} hasHistory={Object.keys(history).length > 0} />}

        {rows.map(r => (
          <Row key={r.key} title={r.title} sub={r.sub} load={r.load} variant={r.variant} minItems={3} />
        ))}
      </div>
    </main>
  )
}

function RecoRows({ reco, kind, hasHistory }) {
  const [busy, setBusy] = useState(false)
  const run = async () => {
    setBusy(true)
    try {
      await refreshReco()
      toast('Nouvelles recos prêtes ✨')
    } catch (e) {
      toast(e.message)
    } finally {
      setBusy(false)
    }
  }
  const refreshBtn = (
    <button className="row-action" onClick={run} disabled={busy}>
      <Refresh className={busy ? 'spin' : ''} /> {busy ? 'Claude réfléchit…' : 'Actualiser'}
    </button>
  )

  if (!reco?.rows?.length) {
    return (
      <div className="row">
        <div className="reco-cta">
          <Sparkle width="34" height="34" style={{ color: 'var(--accent)', flex: 'none' }} />
          <div>
            <h3>Tes recos par Claude</h3>
            <p>
              {hasHistory
                ? 'Claude analyse ce que tu as regardé, tes notes et ce qui t’a accroché pour te proposer des titres du même univers.'
                : 'Regarde et note quelques titres : Claude s’en servira pour te proposer des films et séries dans le même univers. Tu peux déjà lancer une première sélection.'}
            </p>
          </div>
          <button className="btn btn-accent btn-sm" onClick={run} disabled={busy}>
            {busy ? <Refresh className="spin" /> : <Sparkle />} {busy ? 'Analyse…' : 'Générer'}
          </button>
        </div>
      </div>
    )
  }

  return reco.rows.map((r, i) => {
    const items = r.items.filter(it => kind === 'all' || it.type === kind)
    return (
      <Row
        key={'reco' + i + reco.at}
        title={
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <Sparkle width="18" height="18" style={{ color: 'var(--accent)' }} /> {r.title}
          </span>
        }
        sub={i === 0 ? `Claude · ${timeAgo(reco.at)}` : null}
        items={items}
        minItems={3}
        action={i === 0 ? refreshBtn : null}
      />
    )
  })
}
