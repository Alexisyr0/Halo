import { useEffect, useState } from 'react'
import { NavLink, Link } from 'react-router-dom'
import { Search, Home, Film, Tv, Bookmark, User } from './Icons.jsx'
import { useStore } from '../lib/store.js'

export default function Nav() {
  const [solid, setSolid] = useState(false)
  const email = useStore(s => s.auth?.user?.email)
  useEffect(() => {
    const on = () => setSolid(window.scrollY > 30)
    on()
    window.addEventListener('scroll', on, { passive: true })
    return () => window.removeEventListener('scroll', on)
  }, [])
  const initial = (email || 'H')[0].toUpperCase()
  return (
    <>
      <header className={'nav' + (solid ? ' solid' : '')}>
        <Link to="/" className="brand" aria-label="Halo — accueil">
          <span className="brand-mark" />
          Halo
        </Link>
        <nav className="nav-links">
          <NavLink to="/" end>Accueil</NavLink>
          <NavLink to="/series">Séries</NavLink>
          <NavLink to="/films">Films</NavLink>
          <NavLink to="/ma-liste">Mon suivi</NavLink>
        </nav>
        <div className="nav-right">
          <NavLink to="/recherche" className="nav-icon" aria-label="Rechercher">
            <Search />
          </NavLink>
          <NavLink to="/profil" aria-label="Profil">
            <span className="avatar">{initial}</span>
          </NavLink>
        </div>
      </header>
      <nav className="tabbar">
        <NavLink to="/" end><Home />Accueil</NavLink>
        <NavLink to="/series"><Tv />Séries</NavLink>
        <NavLink to="/films"><Film />Films</NavLink>
        <NavLink to="/recherche"><Search />Recherche</NavLink>
        <NavLink to="/ma-liste"><Bookmark />Suivi</NavLink>
        <NavLink to="/profil"><User />Profil</NavLink>
      </nav>
    </>
  )
}
