import { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { Search as SearchIcon } from '../components/Icons.jsx'
import { Card } from '../components/Row.jsx'
import Row from '../components/Row.jsx'
import { searchAll, hasTmdb, tmdbList } from '../lib/meta.js'
import { typeLabel } from '../lib/util.js'

export default function Search() {
  const [q, setQ] = useState(() => sessionStorage.getItem('halo.q') || '')
  const [results, setResults] = useState(null)
  const [busy, setBusy] = useState(false)
  const [tmdbOn, setTmdbOn] = useState(false)
  const input = useRef(null)

  useEffect(() => {
    input.current?.focus()
    hasTmdb().then(setTmdbOn)
  }, [])

  useEffect(() => {
    sessionStorage.setItem('halo.q', q)
    if (q.trim().length < 2) {
      setResults(null)
      return
    }
    setBusy(true)
    const t = setTimeout(() => {
      searchAll(q.trim())
        .then(setResults)
        .catch(() => setResults([]))
        .finally(() => setBusy(false))
    }, 280)
    return () => clearTimeout(t)
  }, [q])

  return (
    <main className="page">
      <div className="search-box">
        <SearchIcon />
        <input
          ref={input}
          value={q}
          onChange={e => setQ(e.target.value)}
          placeholder="Films, séries, sagas…"
          enterKeyHint="search"
          autoCorrect="off"
          spellCheck={false}
        />
      </div>
      {busy && !results && <div className="loading-line" />}
      {results && results.length === 0 && <div className="empty">Aucun résultat pour « {q} ».</div>}
      {results && results.length > 0 && (
        <div className="poster-grid">
          {results.map((r, i) => (
            <motion.div key={r.key} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i * 0.02, 0.3) }}>
              <Card item={r} variant="poster" />
              <div className="poster-cap">
                {r.title}
                <small>
                  {typeLabel(r.type)}
                  {r.year ? ` · ${r.year}` : ''}
                </small>
              </div>
            </motion.div>
          ))}
        </div>
      )}
      {!results && !busy && tmdbOn && (
        <div style={{ margin: '0 calc(var(--pad) * -1)' }}>
          <Row title="Tendances du jour" load={trending} variant="poster" />
        </div>
      )}
    </main>
  )
}

const trending = () => tmdbList('trending/all/day')
