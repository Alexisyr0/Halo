// Lecture des infos de qualité d'une source + liens vers lecteurs externes.

export function describeStream(s) {
  const text = `${s.name || ''} ${s.title || ''} ${s.description || ''} ${s.behaviorHints?.filename || ''}`
  const t = text.toLowerCase()
  let quality = null
  if (/2160p|\b4k\b|uhd/.test(t)) quality = '4K'
  else if (/1080p|fhd/.test(t)) quality = '1080p'
  else if (/720p/.test(t)) quality = '720p'
  else if (/480p|sd\b/.test(t)) quality = 'SD'
  const hdr = /dolby ?vision|\bdv\b/.test(t) ? 'Dolby Vision' : /hdr10\+?|\bhdr\b/.test(t) ? 'HDR' : null
  const codec = /hevc|x265|h\.?265/.test(t) ? 'HEVC' : /av1/.test(t) ? 'AV1' : /x264|h\.?264|avc/.test(t) ? 'H.264' : null
  const sizeMatch = text.match(/(\d+(?:[.,]\d+)?)\s?(GB|Go|MB|Mo)\b/i)
  const size = sizeMatch ? `${sizeMatch[1].replace(',', '.')} ${/g/i.test(sizeMatch[2]) ? 'Go' : 'Mo'}` : null
  const bytes = s.behaviorHints?.videoSize
  const sizeLabel = size || (bytes ? `${(bytes / 1e9).toFixed(1)} Go` : null)
  const french = /\bfr(ench)?\b|vff|vf2|truefrench|multi|🇫🇷/i.test(text)
  const filename = s.behaviorHints?.filename || ''
  const isMkv = /\.mkv\b/i.test(filename) || /\.mkv\b/i.test(s.url || '')
  const playable = Boolean(s.url) && !s.infoHash
  const webReady = playable && !s.behaviorHints?.notWebReady && !isMkv && codec !== 'HEVC' ? true : playable ? 'maybe' : false
  const rank =
    (quality === '4K' ? 40 : quality === '1080p' ? 50 : quality === '720p' ? 30 : 10) +
    (webReady === true ? 30 : webReady === 'maybe' ? 10 : -100) +
    (french ? 8 : 0)
  return { quality, hdr, codec, size: sizeLabel, french, playable, webReady, isMkv, rank }
}

export function streamLines(s) {
  const name = (s.name || '').replace(/\n/g, ' · ')
  const title = (s.title || s.description || '').split('\n').filter(Boolean)
  return { name, lines: title.slice(0, 3) }
}

export function externalLinks(url) {
  const u = encodeURIComponent(url)
  return [
    { id: 'iina', label: 'IINA', href: `iina://weblink?url=${u}`, platform: 'mac' },
    { id: 'vlc', label: 'VLC', href: `vlc-x-callback://x-callback-url/stream?url=${u}`, platform: 'ios' },
    { id: 'infuse', label: 'Infuse', href: `infuse://x-callback-url/play?url=${u}`, platform: 'all' },
    { id: 'vlcmac', label: 'VLC (Mac)', href: `vlc://${url}`, platform: 'mac' }
  ]
}

export function isIOS() {
  return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
}
