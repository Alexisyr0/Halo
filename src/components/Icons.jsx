const s = { fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' }

export const Play = p => (
  <svg viewBox="0 0 24 24" {...p}><path fill="currentColor" d="M7 4.8v14.4a1 1 0 0 0 1.5.86l11.6-7.2a1 1 0 0 0 0-1.72L8.5 3.94A1 1 0 0 0 7 4.8Z" /></svg>
)
export const Pause = p => (
  <svg viewBox="0 0 24 24" {...p}><rect x="5.5" y="4" width="4.5" height="16" rx="1.2" fill="currentColor" /><rect x="14" y="4" width="4.5" height="16" rx="1.2" fill="currentColor" /></svg>
)
export const Info = p => (
  <svg viewBox="0 0 24 24" {...p}><circle cx="12" cy="12" r="9.5" {...s} /><path {...s} d="M12 11v6M12 7.5v.01" strokeWidth="2.4" /></svg>
)
export const Plus = p => (
  <svg viewBox="0 0 24 24" {...p}><path {...s} d="M12 5v14M5 12h14" /></svg>
)
export const Check = p => (
  <svg viewBox="0 0 24 24" {...p}><path {...s} d="m5 12.5 4.5 4.5L19 7.5" strokeWidth="2.4" /></svg>
)
export const Close = p => (
  <svg viewBox="0 0 24 24" {...p}><path {...s} d="M6 6l12 12M18 6 6 18" /></svg>
)
export const ChevronL = p => (
  <svg viewBox="0 0 24 24" {...p}><path {...s} d="m15 5-7 7 7 7" strokeWidth="2.4" /></svg>
)
export const ChevronR = p => (
  <svg viewBox="0 0 24 24" {...p}><path {...s} d="m9 5 7 7-7 7" strokeWidth="2.4" /></svg>
)
export const ChevronD = p => (
  <svg viewBox="0 0 24 24" {...p}><path {...s} d="m6 9 6 6 6-6" strokeWidth="2.4" /></svg>
)
export const Back = p => (
  <svg viewBox="0 0 24 24" {...p}><path {...s} d="M19 12H5M11 5l-7 7 7 7" /></svg>
)
export const Search = p => (
  <svg viewBox="0 0 24 24" {...p}><circle cx="11" cy="11" r="7" {...s} /><path {...s} d="m20 20-3.5-3.5" /></svg>
)
export const Home = p => (
  <svg viewBox="0 0 24 24" {...p}><path {...s} d="M4 10.5 12 4l8 6.5V19a1 1 0 0 1-1 1h-4.5v-6h-5v6H5a1 1 0 0 1-1-1v-8.5Z" /></svg>
)
export const Film = p => (
  <svg viewBox="0 0 24 24" {...p}><rect x="3.5" y="4" width="17" height="16" rx="2.5" {...s} /><path {...s} d="M7.5 4v16M16.5 4v16M3.5 9h4M3.5 15h4M16.5 9h4M16.5 15h4" /></svg>
)
export const Tv = p => (
  <svg viewBox="0 0 24 24" {...p}><rect x="3" y="6" width="18" height="12.5" rx="2.5" {...s} /><path {...s} d="m8.5 2.5 3.5 3.5 3.5-3.5M8 21.5h8" /></svg>
)
export const Bookmark = p => (
  <svg viewBox="0 0 24 24" {...p}><path {...s} d="M6 4.5A1.5 1.5 0 0 1 7.5 3h9A1.5 1.5 0 0 1 18 4.5V21l-6-4-6 4V4.5Z" /></svg>
)
export const User = p => (
  <svg viewBox="0 0 24 24" {...p}><circle cx="12" cy="8" r="4" {...s} /><path {...s} d="M4.5 20.5c1.4-3.6 4.2-5.5 7.5-5.5s6.1 1.9 7.5 5.5" /></svg>
)
export const Star = p => (
  <svg viewBox="0 0 24 24" {...p}><path fill="currentColor" d="M12 2.8 14.8 8.6l6.4.9-4.6 4.5 1.1 6.3L12 17.3l-5.7 3 1.1-6.3L2.8 9.5l6.4-.9L12 2.8Z" /></svg>
)
export const Sparkle = p => (
  <svg viewBox="0 0 24 24" {...p}><path fill="currentColor" d="M12 2c.5 4.6 2.4 7.4 7.5 8.2v1.6C14.4 12.6 12.5 15.4 12 20h-1.6c-.5-4.6-2.4-7.4-7.4-8.2v-1.6C8 9.4 9.9 6.6 10.4 2H12Z" /><path fill="currentColor" d="M19 15c.2 1.8.9 2.7 2.8 3v.8c-1.9.3-2.6 1.2-2.8 3h-.8c-.2-1.8-.9-2.7-2.8-3V18c1.9-.3 2.6-1.2 2.8-3h.8Z" opacity=".7" /></svg>
)
export const Refresh = p => (
  <svg viewBox="0 0 24 24" {...p}><path {...s} d="M20 11a8 8 0 0 0-14.6-4.5M4 4v4h4M4 13a8 8 0 0 0 14.6 4.5M20 20v-4h-4" /></svg>
)
export const Volume = p => (
  <svg viewBox="0 0 24 24" {...p}><path fill="currentColor" d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" /><path {...s} d="M15.5 9a4.5 4.5 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11" /></svg>
)
export const Mute = p => (
  <svg viewBox="0 0 24 24" {...p}><path fill="currentColor" d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" /><path {...s} d="m16 9.5 5 5M21 9.5l-5 5" /></svg>
)
export const Fullscreen = p => (
  <svg viewBox="0 0 24 24" {...p}><path {...s} d="M4 9V5a1 1 0 0 1 1-1h4M15 4h4a1 1 0 0 1 1 1v4M20 15v4a1 1 0 0 1-1 1h-4M9 20H5a1 1 0 0 1-1-1v-4" /></svg>
)
export const ExitFull = p => (
  <svg viewBox="0 0 24 24" {...p}><path {...s} d="M9 4v4a1 1 0 0 1-1 1H4M20 9h-4a1 1 0 0 1-1-1V4M15 20v-4a1 1 0 0 1 1-1h4M4 15h4a1 1 0 0 1 1 1v4" /></svg>
)
export const Subs = p => (
  <svg viewBox="0 0 24 24" {...p}><rect x="3" y="5" width="18" height="14" rx="2.5" {...s} /><path {...s} d="M7 12.5h3M13 12.5h4M7 15.5h6M15 15.5h2" /></svg>
)
export const Layers = p => (
  <svg viewBox="0 0 24 24" {...p}><path {...s} d="m12 3 9 5-9 5-9-5 9-5Z" /><path {...s} d="m3 13 9 5 9-5" /></svg>
)
export const Next = p => (
  <svg viewBox="0 0 24 24" {...p}><path fill="currentColor" d="M5 5.3v13.4a.8.8 0 0 0 1.2.7l9.6-6.7a.8.8 0 0 0 0-1.4L6.2 4.6a.8.8 0 0 0-1.2.7Z" /><rect x="17" y="4.5" width="2.5" height="15" rx="1" fill="currentColor" /></svg>
)
export const Rewind = p => (
  <svg viewBox="0 0 24 24" {...p}><path {...s} d="M4 12a8 8 0 1 0 2.4-5.7L4 8.5" /><path {...s} d="M4 4v4.5h4.5" /><text x="12" y="15.5" textAnchor="middle" fontSize="7.5" fontWeight="800" fill="currentColor" fontFamily="system-ui">10</text></svg>
)
export const Forward = p => (
  <svg viewBox="0 0 24 24" {...p}><path {...s} d="M20 12a8 8 0 1 1-2.4-5.7L20 8.5" /><path {...s} d="M20 4v4.5h-4.5" /><text x="12" y="15.5" textAnchor="middle" fontSize="7.5" fontWeight="800" fill="currentColor" fontFamily="system-ui">10</text></svg>
)
export const External = p => (
  <svg viewBox="0 0 24 24" {...p}><path {...s} d="M14 4h6v6M20 4l-9 9M18 14v4.5a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 4 18.5v-11A1.5 1.5 0 0 1 5.5 6H10" /></svg>
)
export const ThumbUp = p => (
  <svg viewBox="0 0 24 24" {...p}><path {...s} d="M7 10.5V20H4.5a1 1 0 0 1-1-1v-7.5a1 1 0 0 1 1-1H7Zm0 0 4-7a2.2 2.2 0 0 1 2.6 2.6L12.8 9.5h5.4a2 2 0 0 1 2 2.4l-1.3 6.5a2 2 0 0 1-2 1.6H7" /></svg>
)
export const ThumbDown = p => (
  <svg viewBox="0 0 24 24" {...p}><g transform="rotate(180 12 12)"><path {...s} d="M7 10.5V20H4.5a1 1 0 0 1-1-1v-7.5a1 1 0 0 1 1-1H7Zm0 0 4-7a2.2 2.2 0 0 1 2.6 2.6L12.8 9.5h5.4a2 2 0 0 1 2 2.4l-1.3 6.5a2 2 0 0 1-2 1.6H7" /></g></svg>
)
export const Link = p => (
  <svg viewBox="0 0 24 24" {...p}><path {...s} d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1 1M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1-1" /></svg>
)
export const Logo = ({ size = 26 }) => <span className="brand-mark" style={{ width: size, height: size }} />
