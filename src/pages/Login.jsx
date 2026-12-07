import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { login, loginWithKey, CINEMETA, fetchCatalog } from '../lib/stremio.js'
import { hasTmdb, tmdbList } from '../lib/meta.js'
import { setState } from '../lib/store.js'

export default function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [key, setKey] = useState('')
  const [useKey, setUseKey] = useState(false)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const [posters, setPosters] = useState([])

  useEffect(() => {
    ;(async () => {
      try {
        if (await hasTmdb()) {
          const [a, b] = await Promise.all([tmdbList('trending/all/week'), tmdbList('trending/all/week', { page: 2 })])
          setPosters([...a, ...b].map(i => i.poster).filter(Boolean))
        } else {
          const m = await fetchCatalog(CINEMETA, 'movie', 'top')
          setPosters(m.map(x => x.poster).filter(Boolean))
        }
      } catch {}
    })()
  }, [])

  const submit = async e => {
    e.preventDefault()
    setErr('')
    setBusy(true)
    try {
      if (useKey) await loginWithKey(key.trim())
      else await login(email.trim(), password)
    } catch (e2) {
      const m = String(e2.message || '')
      setErr(/user_not_found|wrong_pass|password|passphrase/i.test(m) ? 'E-mail ou mot de passe refusé par Stremio' : m || 'Connexion impossible')
    }
    setBusy(false)
  }

  const tiles = posters.length ? Array.from({ length: 48 }, (_, i) => posters[i % posters.length]) : []

  return (
    <div className="login">
      <div className="login-bg" aria-hidden>
        {tiles.map((p, i) => (
          <motion.img key={i} src={p} alt="" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: (i % 16) * 0.04, duration: 0.8 }} />
        ))}
      </div>
      <div className="login-shade" />
      <motion.div className="login-card" initial={{ opacity: 0, y: 24, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}>
        <div className="brand">
          <span className="brand-mark" />
          Halo
        </div>
        <p className="lead">Connecte ton compte Stremio : tes addons arrivent tout seuls.</p>
        <form onSubmit={submit}>
          {useKey ? (
            <input className="field" placeholder="Clé de session Stremio (authKey)" value={key} onChange={e => setKey(e.target.value)} autoFocus />
          ) : (
            <>
              <input className="field" type="email" placeholder="E-mail Stremio" autoComplete="username" autoCapitalize="none" autoCorrect="off" value={email} onChange={e => setEmail(e.target.value)} autoFocus required />
              <input className="field" type="password" placeholder="Mot de passe" autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} required />
            </>
          )}
          <div className="login-err">{err}</div>
          <button className="btn btn-accent" disabled={busy}>
            {busy ? 'Connexion…' : 'Se connecter'}
          </button>
        </form>
        <div className="login-alt">
          <button onClick={() => setUseKey(!useKey)}>{useKey ? 'Utiliser e-mail et mot de passe' : 'Compte Google/Facebook ? Utilise ta clé'}</button>
          <br />
          <br />
          <button onClick={() => setState({ auth: { guest: true } }, { sync: false })}>Explorer sans compte</button>
        </div>
      </motion.div>
    </div>
  )
}
