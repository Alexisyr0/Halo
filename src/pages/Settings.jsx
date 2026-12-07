import { useEffect, useState } from 'react'
import { useStore, setState, getState, logout, syncStatus, pullSync } from '../lib/store.js'
import { refreshAddons, CINEMETA } from '../lib/stremio.js'
import { hasTmdb } from '../lib/meta.js'
import { refreshReco } from '../lib/reco.js'
import { toast } from '../lib/ui.js'
import { Refresh, Sparkle } from '../components/Icons.jsx'
import { timeAgo } from '../lib/util.js'

export default function Settings() {
  const auth = useStore(s => s.auth)
  const addons = useStore(s => s.addons)
  const disabled = useStore(s => s.disabledAddons)
  const settings = useStore(s => s.settings)
  const reco = useStore(s => s.reco)
  const historyCount = useStore(s => Object.keys(s.history).length)
  const [tmdb, setTmdb] = useState(null)
  const [busy, setBusy] = useState(null)
  const [, force] = useState(0)

  useEffect(() => {
    hasTmdb().then(setTmdb)
    pullSync().then(() => force(x => x + 1))
  }, [])

  const set = patch => setState(s => ({ settings: { ...s.settings, ...patch } }))
  const toggleAddon = id =>
    setState(s => ({ disabledAddons: s.disabledAddons.includes(id) ? s.disabledAddons.filter(x => x !== id) : [...s.disabledAddons, id] }))

  const reload = async () => {
    setBusy('addons')
    try {
      const a = await refreshAddons()
      toast(`${a.length} addons synchronisés depuis Stremio`)
    } catch (e) {
      toast(e.message)
    }
    setBusy(null)
  }
  const genReco = async () => {
    setBusy('reco')
    try {
      await refreshReco()
      toast('Nouvelles recos prêtes ✨ (accueil)')
    } catch (e) {
      toast(e.message)
    }
    setBusy(null)
  }
  const exportData = () => {
    const { history, list } = getState()
    const blob = new Blob([JSON.stringify({ history, list }, null, 2)], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = 'halo-suivi.json'
    a.click()
  }

  const shown = addons.length ? addons : [CINEMETA]

  return (
    <main className="page settings">
      <h1>Profil</h1>
      <p className="lead">{auth?.user?.email || 'Mode invité'}</p>

      <section className="panel">
        <h2>Tes addons Stremio</h2>
        <p className="desc">Récupérés automatiquement depuis ton compte. Désactive ceux que tu ne veux pas voir dans Halo (ça ne change rien dans Stremio).</p>
        {shown.map(a => {
          const id = a.manifest.id
          const on = !disabled.includes(id)
          return (
            <div className="addon" key={a.transportUrl}>
              <div className="addon-logo">{a.manifest.logo ? <img src={a.manifest.logo} alt="" /> : a.manifest.name?.[0]}</div>
              <div className="addon-main">
                <div className="addon-name">{a.manifest.name}</div>
                <div className="addon-desc">
                  {(a.manifest.resources || []).map(r => (typeof r === 'string' ? r : r.name)).join(' · ')}
                  {a.manifest.version ? ` · v${a.manifest.version}` : ''}
                </div>
              </div>
              <button className={'switch' + (on ? ' on' : '')} onClick={() => toggleAddon(id)} aria-label={on ? 'Désactiver' : 'Activer'} />
            </div>
          )
        })}
        {auth?.authKey && (
          <button className="btn btn-quiet" style={{ marginTop: 14 }} onClick={reload} disabled={busy === 'addons'}>
            <Refresh className={busy === 'addons' ? 'spin' : ''} /> Resynchroniser depuis Stremio
          </button>
        )}
      </section>

      <section className="panel">
        <h2>Recos IA (Claude)</h2>
        <p className="desc">
          Claude reçoit un résumé très léger de ton suivi ({historyCount} titre{historyCount > 1 ? 's' : ''} : titres, notes, accroche) et propose des rangées thématiques.
          {reco?.at ? ` Dernière sélection ${timeAgo(reco.at)}.` : ''}
        </p>
        <input
          className="field"
          placeholder="Envie du moment (optionnel) : ex. « séries courtes, ambiance nordique »"
          value={settings.hint || ''}
          onChange={e => set({ hint: e.target.value })}
          style={{ marginBottom: 12 }}
        />
        <button className="btn btn-accent btn-sm" onClick={genReco} disabled={busy === 'reco' || !auth?.authKey}>
          {busy === 'reco' ? <Refresh className="spin" /> : <Sparkle />} Actualiser mes recos
        </button>
      </section>

      <section className="panel">
        <h2>Lecture</h2>
        <div className="addon">
          <div className="addon-main">
            <div className="addon-name">Épisode suivant automatique</div>
            <div className="addon-desc">Enchaîne la série avec la meilleure source disponible</div>
          </div>
          <button className={'switch' + (settings.autoplayNext ? ' on' : '')} onClick={() => set({ autoplayNext: !settings.autoplayNext })} />
        </div>
        <div className="addon">
          <div className="addon-main">
            <div className="addon-name">Sous-titres français automatiques</div>
            <div className="addon-desc">Active les sous-titres FR dès qu'ils sont disponibles</div>
          </div>
          <button className={'switch' + (settings.autoSubs ? ' on' : '')} onClick={() => set({ autoSubs: !settings.autoSubs, subtitleLang: 'fre' })} />
        </div>
      </section>

      <section className="panel">
        <h2>Services</h2>
        <div className="status-row">
          <span className={'status-dot ' + (tmdb ? 'ok' : tmdb === false ? 'ko' : '')} /> TMDB (fiches en français, visuels, tendances) :{' '}
          {tmdb ? 'actif' : tmdb === false ? 'clé TMDB_KEY absente' : '…'}
        </div>
        <div className="status-row">
          <span className={'status-dot ' + (syncStatus.enabled ? 'ok' : syncStatus.enabled === false ? 'ko' : '')} /> Synchro Mac ↔ iPhone :{' '}
          {syncStatus.enabled ? `active${syncStatus.last ? ' · ' + timeAgo(syncStatus.last) : ''}` : syncStatus.enabled === false ? 'KV non configuré (suivi local uniquement)' : '…'}
        </div>
      </section>

      <section className="panel">
        <h2>Données</h2>
        <p className="desc">Ton suivi est enregistré sur cet appareil et, si la synchro est active, dans ton espace Cloudflare.</p>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button className="btn btn-quiet" onClick={exportData}>
            Exporter mon suivi
          </button>
          <button
            className="btn btn-quiet"
            onClick={() => {
              logout()
              location.href = '/'
            }}
          >
            Se déconnecter
          </button>
        </div>
      </section>
    </main>
  )
}
