import { useEffect, lazy, Suspense } from 'react'
import { Routes, Route, useLocation, Navigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import Nav from './components/Nav.jsx'
import DetailModal from './components/DetailModal.jsx'
import SourcePicker from './components/SourcePicker.jsx'
import RatingSheet from './components/RatingSheet.jsx'
import { PreviewHost } from './components/Row.jsx'
import Home from './pages/Home.jsx'
import Search from './pages/Search.jsx'
import MyList from './pages/MyList.jsx'
import Settings from './pages/Settings.jsx'
import Login from './pages/Login.jsx'
import { useStore, pullSync } from './lib/store.js'
import { refreshAddons } from './lib/stremio.js'
import { useUI, clearToast } from './lib/ui.js'

const Player = lazy(() => import('./pages/Player.jsx'))

function Toast() {
  const t = useUI(s => s.toast)
  return (
    <AnimatePresence>
      {t && (
        <motion.div
          key={t.id}
          className="toast"
          initial={{ opacity: 0, y: 20, x: '-50%' }}
          animate={{ opacity: 1, y: 0, x: '-50%' }}
          exit={{ opacity: 0, y: 10, x: '-50%' }}
          transition={{ type: 'spring', damping: 26, stiffness: 340 }}
        >
          {t.message}
          {t.action && (
            <button
              onClick={() => {
                t.action.run()
                clearToast()
              }}
            >
              {t.action.label}
            </button>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  )
}

const fade = {
  initial: { opacity: 0 },
  animate: { opacity: 1, transition: { duration: 0.45, ease: [0.22, 1, 0.36, 1] } },
  exit: { opacity: 0, transition: { duration: 0.2 } }
}
const Page = ({ children }) => <motion.div {...fade}>{children}</motion.div>

export default function App() {
  const auth = useStore(s => s.auth)
  const location = useLocation()
  const background = location.state?.background
  const authKey = auth?.authKey

  useEffect(() => {
    if (!authKey) return
    refreshAddons().catch(() => {})
    pullSync()
    const onFocus = () => pullSync()
    window.addEventListener('focus', onFocus)
    return () => window.removeEventListener('focus', onFocus)
  }, [authKey])

  useEffect(() => {
    if (!background) window.scrollTo({ top: 0 })
  }, [location.pathname])

  if (!auth) return <Login />

  const isPlayer = location.pathname.startsWith('/watch/')
  const mainLocation = background || location

  return (
    <>
      {!isPlayer && <Nav />}
      <AnimatePresence mode="wait" initial={false}>
        <Routes location={mainLocation} key={mainLocation.pathname}>
          <Route path="/" element={<Page><Home kind="all" /></Page>} />
          <Route path="/films" element={<Page><Home kind="movie" /></Page>} />
          <Route path="/series" element={<Page><Home kind="series" /></Page>} />
          <Route path="/recherche" element={<Page><Search /></Page>} />
          <Route path="/ma-liste" element={<Page><MyList /></Page>} />
          <Route path="/profil" element={<Page><Settings /></Page>} />
          <Route path="/title/:type/:id" element={<><Home kind="all" /><DetailModal asPage /></>} />
          <Route path="/watch/:type/:id/:videoId" element={<Suspense fallback={<div className="player"><div className="p-spinner" /></div>}><Player /></Suspense>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AnimatePresence>
      <AnimatePresence>
        {background && (
          <Routes location={location} key="modal">
            <Route path="/title/:type/:id" element={<DetailModal />} />
          </Routes>
        )}
      </AnimatePresence>
      {!isPlayer && <PreviewHost />}
      <SourcePicker />
      <RatingSheet />
      <Toast />
    </>
  )
}
