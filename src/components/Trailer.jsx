// Bande-annonce YouTube en fond, muette par défaut, pilotable (son on/off).
import { forwardRef, useImperativeHandle, useRef } from 'react'

const Trailer = forwardRef(function Trailer({ id, start = 6, onEnd }, ref) {
  const frame = useRef(null)
  const send = (func, args = []) =>
    frame.current?.contentWindow?.postMessage(JSON.stringify({ event: 'command', func, args }), '*')
  useImperativeHandle(ref, () => ({
    mute: () => send('mute'),
    unmute: () => {
      send('unMute')
      send('setVolume', [70])
    }
  }))
  const src =
    `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&mute=1&controls=0&disablekb=1&fs=0` +
    `&loop=1&playlist=${id}&modestbranding=1&playsinline=1&rel=0&iv_load_policy=3&enablejsapi=1&start=${start}`
  return (
    <iframe
      ref={frame}
      src={src}
      title="Bande-annonce"
      allow="autoplay; encrypted-media"
      onLoad={() => setTimeout(() => send('mute'), 300)}
      tabIndex={-1}
    />
  )
})

export default Trailer

export const canAutoplayTrailers = () =>
  typeof window !== 'undefined' &&
  window.matchMedia('(hover: hover) and (min-width: 900px)').matches &&
  !window.matchMedia('(prefers-reduced-motion: reduce)').matches
