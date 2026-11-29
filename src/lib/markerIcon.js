import L from 'leaflet'

// Plain CSS teardrop pins instead of Leaflet's default image-based icon,
// which needs asset-path workarounds under Vite.
//
// A marker with a kind (a settlement imported from the world map: great
// city, city, castle, town, village) is a small coloured dot instead, sized
// by importance so hundreds of them stay readable. DM-only dots are hollow.
const DOT_SIZE = { great: 16, city: 12, castle: 12, town: 9, village: 8 }

export const MARKER_KINDS = [
  { value: 'great', label: 'Great city' },
  { value: 'city', label: 'City' },
  { value: 'castle', label: 'Fortress' },
  { value: 'town', label: 'Town' },
  { value: 'village', label: 'Village' },
]

const cache = new Map()

export function markerIcon(visibility, kind, selected = false) {
  const key = `${visibility}|${kind ?? ''}|${selected}`
  if (cache.has(key)) return cache.get(key)
  const dm = visibility === 'dm'
  let icon
  if (kind && DOT_SIZE[kind]) {
    const size = DOT_SIZE[kind]
    icon = L.divIcon({
      className: 'map-marker-icon',
      html: `<span class="map-dot map-dot-${kind}${dm ? ' map-dot-dm' : ''}${selected ? ' map-dot-selected' : ''}"></span>`,
      iconSize: [size, size],
      iconAnchor: [size / 2, size / 2],
      popupAnchor: [0, -size / 2],
      tooltipAnchor: [0, -size / 2],
    })
  } else {
    icon = L.divIcon({
      className: 'map-marker-icon',
      html: `<span class="map-pin${dm ? ' map-pin-dm' : ''}${selected ? ' map-pin-selected' : ''}"></span>`,
      iconSize: [30, 40],
      iconAnchor: [15, 38],
      popupAnchor: [0, -34],
      tooltipAnchor: [0, -34],
    })
  }
  cache.set(key, icon)
  return icon
}
