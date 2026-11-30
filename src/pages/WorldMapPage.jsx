import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { supabase } from '../lib/supabaseClient'
import { useMaps } from '../hooks/useMaps'
import { useMapMarkers } from '../hooks/useMapMarkers'
import { useMapRegions } from '../hooks/useMapRegions'
import { useCampaignContext } from '../contexts/CampaignContext'
import { getWorldHeroImageUrl } from '../lib/worldStorage'
import MapWithRegions from '../components/MapWithRegions'
import CampaignHome, { CampaignHomeCards } from '../components/CampaignHome'
import { useCampaignHomes } from '../hooks/useCampaignHomes'

export default function WorldMapPage() {
  const { slug } = useParams()
  const { campaigns, campaignId, setCampaignId, setWorldId, timelines, timelineId, setTimelineId } =
    useCampaignContext()
  const [world, setWorld] = useState(null)
  const [loading, setLoading] = useState(true)
  const [mapId, setMapId] = useState('')

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    supabase
      .from('worlds')
      .select('*')
      .eq('slug', slug)
      .single()
      .then(({ data }) => {
        if (!cancelled) {
          setWorld(data ?? null)
          setLoading(false)
        }
      })
    return () => {
      cancelled = true
    }
  }, [slug])

  // Just landing on a world's page registers it as the session's active
  // world — locations/People/Search then auto-filter to it even before a
  // specific campaign is picked below.
  useEffect(() => {
    if (world) setWorldId(world.id)
    // Only world?.id, not setWorldId: that function is recreated on every
    // CampaignProvider render (it's not memoized), and depending on it here
    // would loop — calling it updates provider state, which re-renders the
    // provider, which recreates setWorldId, re-triggering this effect.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [world?.id])

  // Campaign selection is world-first now: only offer/apply a campaign that
  // actually belongs to this world. If the globally-remembered campaignId
  // is from a different world (e.g. left over from a previous world visit),
  // treat this world's view as "all campaigns" rather than silently
  // filtering maps by a campaign that isn't even listed in the picker.
  const worldCampaigns = world ? campaigns.filter((c) => c.world_id === world.id) : []
  const effectiveCampaignId = worldCampaigns.some((c) => c.id === campaignId) ? campaignId : ''

  // Each campaign's home page: an entry tagged home-page. The picked
  // campaign's shows in full above the map; with no campaign picked, every
  // campaign that has one gets a card to jump into it.
  const campaignHomes = useCampaignHomes(worldCampaigns)
  const activeHome = effectiveCampaignId ? campaignHomes.get(effectiveCampaignId) : null

  const { maps, loading: mapsLoading } = useMaps({ worldId: world?.id })

  // Timelines are the world's eras, each with its own maps. Picking a
  // campaign narrows the timeline picker to the ones it's played in; with no
  // campaign picked, every timeline in the world is offered.
  const worldTimelines = world ? timelines.filter((t) => t.world_id === world.id) : []
  const timelineOptions = effectiveCampaignId
    ? worldTimelines.filter((t) => (t.campaign_ids ?? []).includes(effectiveCampaignId))
    : worldTimelines
  const activeTimeline = timelineOptions.find((t) => t.id === timelineId) ?? null

  // Switching to a campaign that isn't played in the current timeline moves
  // to the campaign's first timeline, as does a remembered timeline that
  // doesn't fit the campaign. Choosing "All timelines" by hand is left alone.
  // Waits until timelines have loaded.
  const lastCampaignId = useRef(null)
  useEffect(() => {
    if (worldTimelines.length === 0) return
    const campaignChanged =
      lastCampaignId.current !== null && lastCampaignId.current !== effectiveCampaignId
    lastCampaignId.current = effectiveCampaignId
    if (!effectiveCampaignId || activeTimeline) return
    if (campaignChanged || timelineId) setTimelineId(timelineOptions[0]?.id ?? '')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [effectiveCampaignId, activeTimeline?.id, timelineId, worldTimelines.length])

  // The maps on offer: the timeline's, in its order (the first is where it
  // opens), or every map in the world by name when no timeline is picked.
  const mapsById = new Map(maps.map((m) => [m.id, m]))
  const timelineMaps = activeTimeline
    ? (activeTimeline.map_ids ?? []).map((id) => mapsById.get(id)).filter(Boolean)
    : []
  const offeredMaps = timelineMaps.length > 0 ? timelineMaps : maps
  const landingMapId = offeredMaps[0]?.id

  // Picking a timeline jumps to its first map, even from a sub-map —
  // switching timelines is a fresh start.
  useEffect(() => {
    if (landingMapId) setMapId(landingMapId)
  }, [activeTimeline?.id, landingMapId])

  // Fallback for a missing/stale mapId (e.g. first load). Any map in the
  // world is fine: a linked region can lead to one outside the timeline.
  useEffect(() => {
    if (landingMapId && !maps.some((m) => m.id === mapId)) setMapId(landingMapId)
  }, [maps, mapId, landingMapId])

  const activeMap = maps.find((m) => m.id === mapId)

  // For the "nothing for this timeline" fallback message: the full,
  // unfiltered marker/region lists for the active map, so we know both
  // whether the current timeline has anything here, and which other
  // world campaigns do.
  const { markers: activeMapMarkers } = useMapMarkers(activeMap?.id)
  const { regions: activeMapRegions } = useMapRegions(activeMap?.id)
  const hasContentForTimeline =
    activeMapMarkers.some((m) => !m.campaign_id || m.campaign_id === effectiveCampaignId) ||
    activeMapRegions.some((r) => !r.campaign_id || r.campaign_id === effectiveCampaignId)
  const campaignsWithContentHere = worldCampaigns.filter(
    (c) =>
      activeMapMarkers.some((m) => m.campaign_id === c.id) ||
      activeMapRegions.some((r) => r.campaign_id === c.id)
  )

  if (loading) return <p className="page status-message">Loading...</p>
  if (!world) return <p className="page status-message error">Couldn't find that world.</p>

  return (
    <section className="page-wide single-map-page">
      {world.hero_image_path ? (
        <div
          className="world-map-hero"
          style={{ backgroundImage: `url(${getWorldHeroImageUrl(world.hero_image_path)})` }}
        >
          <div className="world-map-hero-overlay">
            <h1>{world.name}</h1>
            {world.description && <p className="home-tagline">{world.description}</p>}
          </div>
        </div>
      ) : (
        <div className="view-header">
          <h1>{world.name}</h1>
          {world.description && <p className="view-subtitle">{world.description}</p>}
        </div>
      )}

      {(worldCampaigns.length > 0 || worldTimelines.length > 0) && (
        <div className="world-scope-pickers">
          {worldCampaigns.length > 0 && (
            <label>
              Campaign
              <select
                value={effectiveCampaignId}
                onChange={(e) => setCampaignId(e.target.value)}
                aria-label="Filter by campaign"
              >
                <option value="">All campaigns</option>
                {worldCampaigns.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          {timelineOptions.length > 0 && (
            <label>
              Timeline
              <select
                value={activeTimeline?.id ?? ''}
                onChange={(e) => setTimelineId(e.target.value)}
                aria-label="Filter by timeline"
              >
                <option value="">All timelines</option>
                {timelineOptions.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
      )}

      {activeHome && <CampaignHome key={activeHome.id} entry={activeHome} />}

      {!effectiveCampaignId && campaignHomes.size > 0 && (
        <CampaignHomeCards
          campaigns={worldCampaigns.filter((c) => campaignHomes.has(c.id))}
          homes={campaignHomes}
          onPick={setCampaignId}
        />
      )}

      {!mapsLoading && maps.length === 0 && (
        <p className="status-message">No maps have been added for this world yet.</p>
      )}

      {activeMap && effectiveCampaignId && !hasContentForTimeline && (
        <p className="status-message">
          Nothing for {worldCampaigns.find((c) => c.id === effectiveCampaignId)?.name} on this map
          yet.
          {campaignsWithContentHere.length > 0 && (
            <>
              {' '}
              Try:{' '}
              {campaignsWithContentHere.map((c, i) => (
                <span key={c.id}>
                  {i > 0 && ', '}
                  <button type="button" className="link-button" onClick={() => setCampaignId(c.id)}>
                    {c.name}
                  </button>
                </span>
              ))}
            </>
          )}
        </p>
      )}

      {offeredMaps.length > 1 && (
        <nav className="character-hub-tabs world-map-tabs" aria-label="Maps">
          {offeredMaps.map((m) => (
            <button
              key={m.id}
              type="button"
              className={m.id === mapId ? 'active' : ''}
              onClick={() => setMapId(m.id)}
            >
              {m.name}
            </button>
          ))}
        </nav>
      )}

      {activeMap && (
        <MapWithRegions key={activeMap.id} map={activeMap} onNavigateToMap={setMapId} />
      )}

      <p className="home-guidance">
        <Link to="/">&larr; Back to Worlds</Link>
      </p>
    </section>
  )
}
