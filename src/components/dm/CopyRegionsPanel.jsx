import { useMemo, useState } from 'react'
import { supabase } from '../../lib/supabaseClient'
import { useMapRegions } from '../../hooks/useMapRegions'

// Copies regions from another map onto this one: outline, name, links,
// visibility, campaign, per-campaign overrides, and nesting (a copied child
// stays inside its copied parent). Outlines are scaled from the source
// image's size to this one's, so two exports of the same world line up.
export default function CopyRegionsPanel({ map, maps, campaigns, targetRegions, onCopied }) {
  const [sourceId, setSourceId] = useState('')
  const [picked, setPicked] = useState(() => new Set())
  const [replaceSameName, setReplaceSameName] = useState(true)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState(null)

  const source = maps.find((m) => m.id === sourceId)
  const { regions: sourceRegions } = useMapRegions(sourceId)
  const otherMaps = maps.filter((m) => m.id !== map.id)

  // Top-level regions, each followed by the ones inside it.
  const rows = useMemo(() => {
    const byName = (a, b) => a.name.localeCompare(b.name)
    const ids = new Set(sourceRegions.map((r) => r.id))
    const top = sourceRegions.filter((r) => !r.parent_id || !ids.has(r.parent_id)).sort(byName)
    return top.flatMap((r) => [
      { r, depth: 0 },
      ...sourceRegions.filter((c) => c.parent_id === r.id).sort(byName).map((c) => ({ r: c, depth: 1 })),
    ])
  }, [sourceRegions])

  function pickSource(id) {
    setSourceId(id)
    setPicked(new Set())
    setMessage(null)
  }

  function toggle(region) {
    const next = new Set(picked)
    const on = !next.has(region.id)
    // Picking a parent picks what's inside it too; unpicking drops them.
    const family = [region, ...sourceRegions.filter((c) => c.parent_id === region.id)]
    for (const r of region.parent_id ? [region] : family) {
      if (on) next.add(r.id)
      else next.delete(r.id)
    }
    setPicked(next)
  }

  async function copy() {
    if (!source || picked.size === 0) return
    setBusy(true)
    setMessage(null)
    const sx = (map.image_width || 1) / (source.image_width || map.image_width || 1)
    const sy = (map.image_height || 1) / (source.image_height || map.image_height || 1)
    const worldCampaignIds = new Set(campaigns.filter((c) => c.world_id === map.world_id).map((c) => c.id))
    const chosen = sourceRegions.filter((r) => picked.has(r.id))
    // Parents before children, so children can point at their copied parent.
    chosen.sort((a, b) => Number(!!a.parent_id && picked.has(a.parent_id)) - Number(!!b.parent_id && picked.has(b.parent_id)))

    const newIds = new Map() // source region id -> id on this map
    let added = 0
    let updated = 0
    try {
      for (const r of chosen) {
        const parentId = r.parent_id && newIds.has(r.parent_id) ? newIds.get(r.parent_id) : null
        const payload = {
          map_id: map.id,
          name: r.name,
          points: (r.points ?? []).map((p) => ({ x: Math.round(p.x * sx), y: Math.round(p.y * sy) })),
          tag_query: r.tag_query ?? [],
          entry_ids: r.entry_ids ?? [],
          visibility: r.visibility,
          campaign_id: r.campaign_id && worldCampaignIds.has(r.campaign_id) ? r.campaign_id : null,
          // A link that points at this map itself would go nowhere.
          linked_map_id: r.linked_map_id && r.linked_map_id !== map.id ? r.linked_map_id : null,
          parent_id: parentId,
        }
        const same = replaceSameName
          ? targetRegions.find((t) => t.name === r.name && (t.parent_id ?? null) === parentId)
          : null
        const { data: saved, error } = same
          ? await supabase.from('map_regions').update(payload).eq('id', same.id).select('id').single()
          : await supabase.from('map_regions').insert(payload).select('id').single()
        if (error) throw error
        newIds.set(r.id, saved.id)
        if (same) updated++
        else added++

        // Per-campaign overrides come along too (replacing any the target had).
        const { data: links, error: linkError } = await supabase
          .from('region_tag_links')
          .select('campaign_id, tag_query, entry_ids')
          .eq('region_id', r.id)
        if (linkError) throw linkError
        if (same) await supabase.from('region_tag_links').delete().eq('region_id', saved.id)
        const keep = (links ?? []).filter((l) => worldCampaignIds.has(l.campaign_id))
        if (keep.length > 0) {
          const { error: insError } = await supabase
            .from('region_tag_links')
            .insert(keep.map((l) => ({ ...l, region_id: saved.id })))
          if (insError) throw insError
        }
      }
      setMessage(`Copied ${chosen.length} region${chosen.length === 1 ? '' : 's'}: ${added} added, ${updated} updated.`)
      setPicked(new Set())
    } catch (err) {
      setMessage(`Stopped after ${added + updated} of ${chosen.length}: ${err.message}`)
    }
    setBusy(false)
    onCopied?.()
  }

  return (
    <details className="copy-regions">
      <summary>Copy regions from another map</summary>
      <div className="map-picker">
        <label>
          Copy from
          <select value={sourceId} onChange={(e) => pickSource(e.target.value)}>
            <option value="">Choose a map...</option>
            {otherMaps.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        </label>
      </div>

      {source && rows.length === 0 && <p className="map-edit-hint">{source.name} has no regions.</p>}

      {source && rows.length > 0 && (
        <>
          {(source.image_width !== map.image_width || source.image_height !== map.image_height) && (
            <p className="map-edit-hint">
              The maps are different sizes ({source.image_width}×{source.image_height} → {map.image_width}×
              {map.image_height}): outlines are stretched to fit.
            </p>
          )}
          <div className="dm-form-actions">
            <button type="button" className="secondary" onClick={() => setPicked(new Set(sourceRegions.map((r) => r.id)))}>
              Select all
            </button>
            <button type="button" className="secondary" onClick={() => setPicked(new Set())}>
              Select none
            </button>
          </div>
          <ul className="copy-regions-list">
            {rows.map(({ r, depth }) => (
              <li key={r.id} style={{ paddingLeft: `${depth * 1.25}rem` }}>
                <label>
                  <input type="checkbox" checked={picked.has(r.id)} onChange={() => toggle(r)} />
                  {r.name}
                  {r.visibility === 'dm' && <span className="badge badge-dm">DM only</span>}
                </label>
              </li>
            ))}
          </ul>
          <label className="copy-regions-option">
            <input
              type="checkbox"
              checked={replaceSameName}
              onChange={(e) => setReplaceSameName(e.target.checked)}
            />
            Update regions here with the same name instead of adding copies
          </label>
          <div className="dm-form-actions">
            <button type="button" onClick={copy} disabled={busy || picked.size === 0}>
              {busy ? 'Copying…' : `Copy ${picked.size} to ${map.name}`}
            </button>
          </div>
        </>
      )}
      {message && <p className="status-message">{message}</p>}
    </details>
  )
}
