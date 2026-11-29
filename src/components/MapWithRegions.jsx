import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabaseClient'
import { useMapMarkers } from '../hooks/useMapMarkers'
import { useMapRegions } from '../hooks/useMapRegions'
import { useRegionTagLinks } from '../hooks/useRegionTagLinks'
import { useCampaignContext } from '../contexts/CampaignContext'
import { effectiveRegionTarget } from '../lib/tags'
import { getMapImageUrl } from '../lib/mapStorage'
import MapViewer from './MapViewer'
import RegionEntryPanel from './RegionEntryPanel'

// A map plus its regions: hover a region for its name, click it (or pick it
// from the dropdown) to either open a side panel of everything matching its
// tag query and picked entries, or — if it's linked to another map instead — navigate there via
// onNavigateToMap. A region is one or the other, never both.
// Shared by MapDetail and WorldMapPage so this behavior only lives in one
// place.
export default function MapWithRegions({ map, onNavigateToMap }) {
  const { campaignId } = useCampaignContext()
  const { markers: allMarkers } = useMapMarkers(map.id)
  const { regions: allRegions } = useMapRegions(map.id)
  const { links: tagLinks } = useRegionTagLinks(allRegions.map((r) => r.id))
  // A map is shared across every campaign/era in its world now — markers
  // and regions are what's actually timeline-specific. General (no
  // campaign_id) ones always show; a campaign-tagged one only shows when
  // that's the active timeline.
  const markers = allMarkers.filter((m) => !m.campaign_id || m.campaign_id === campaignId)
  const regions = allRegions.filter((r) => !r.campaign_id || r.campaign_id === campaignId)
  const [selectedRegionId, setSelectedRegionId] = useState(null)
  const [entries, setEntries] = useState([])

  useEffect(() => {
    supabase
      .from('entries')
      .select('*')
      .then(({ data }) => setEntries(data ?? []))
  }, [])

  const selectedRegion = regions.find((r) => r.id === selectedRegionId) ?? null
  const linkedMapRegions = regions.filter((r) => r.linked_map_id)
  const browseRegions = regions.filter((r) => !r.linked_map_id)
  // Layers: a region with a parent (a kingdom inside its continent) only
  // shows once its parent or one of its siblings is selected, so the world
  // view shows continents and zooming into one shows what's inside.
  // Once a continent is open its own outline goes away and the regions inside
  // it show thin borders instead; the other continents stay clickable.
  const childrenOf = (id) => regions.filter((r) => r.parent_id === id).sort((a, b) => a.name.localeCompare(b.name))
  const openParentId = selectedRegion ? (selectedRegion.parent_id ?? selectedRegion.id) : null
  const openChildren = openParentId ? childrenOf(openParentId) : []
  const shownRegions = regions
    .filter((r) => (r.parent_id ? r.parent_id === openParentId : !(r.id === openParentId && openChildren.length)))
    .sort((a, b) => Number(!!a.parent_id) - Number(!!b.parent_id)) // children drawn last, on top
  const outlinedRegionIds = new Set(openChildren.map((r) => r.id))
  const byName = (a, b) => a.name.localeCompare(b.name)
  // The dropdown lists top-level regions with their children indented under them.
  const regionOptions = browseRegions
    .filter((r) => !r.parent_id || !browseRegions.some((p) => p.id === r.parent_id))
    .sort(byName)
    .flatMap((r) => [{ region: r, depth: 0 }, ...childrenOf(r.id).map((c) => ({ region: c, depth: 1 }))])

  function activateRegion(region) {
    if (region.linked_map_id) onNavigateToMap?.(region.linked_map_id)
    else setSelectedRegionId(region.id)
  }

  return (
    <div className="map-detail-layout">
      <div className="map-detail-main">
        <p className="view-subtitle">
          Click a marker to jump to its entry, or a region to zoom in and browse it (and the regions
          inside it).
        </p>

        {browseRegions.length > 0 && (
          <div className="map-picker">
            <label>
              Jump to a region
              <select
                value={selectedRegionId ?? ''}
                onChange={(e) => setSelectedRegionId(e.target.value || null)}
              >
                <option value="">Choose a region...</option>
                {regionOptions.map(({ region: r, depth }) => (
                  <option key={r.id} value={r.id}>
                    {depth ? `   ${r.name}` : r.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
        )}

        {linkedMapRegions.length > 0 && (
          <div className="map-region-links">
            {[...linkedMapRegions]
              .sort((a, b) => a.name.localeCompare(b.name))
              .map((r) => (
                <button key={r.id} type="button" onClick={() => onNavigateToMap?.(r.linked_map_id)}>
                  Zoom to {r.name} →
                </button>
              ))}
          </div>
        )}

        <MapViewer
          map={map}
          imageUrl={getMapImageUrl(map.image_path)}
          width={map.image_width}
          height={map.image_height}
          markers={markers}
          regions={shownRegions}
          selectedRegionId={selectedRegionId}
          focusRegion={selectedRegion}
          outlinedRegionIds={outlinedRegionIds}
          onRegionClick={activateRegion}
        />
      </div>

      {selectedRegion && (
        <RegionEntryPanel
          region={selectedRegion}
          target={effectiveRegionTarget(selectedRegion, tagLinks, campaignId)}
          entries={entries}
          subRegions={childrenOf(selectedRegion.id)}
          parentRegion={regions.find((r) => r.id === selectedRegion.parent_id) ?? null}
          onSelectRegion={activateRegion}
          onClose={() => setSelectedRegionId(null)}
        />
      )}
    </div>
  )
}
