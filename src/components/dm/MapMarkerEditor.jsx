import { useEffect, useMemo, useRef, useState } from 'react'
import { supabase } from '../../lib/supabaseClient'
import { useMapMarkers } from '../../hooks/useMapMarkers'
import { useMapRegions } from '../../hooks/useMapRegions'
import { getMapImageUrl } from '../../lib/mapStorage'
import { MARKER_KINDS } from '../../lib/markerIcon'
import { pointInPolygon } from '../../lib/geometry'
import MapViewer from '../MapViewer'

const emptyForm = { id: null, x: 0, y: 0, label: '', visibility: 'public', kind: '', entry_id: '', campaign_id: '' }

// The marker form floats over the map's corner rather than sitting beside
// or below it: beside would resize the map (see .map-detail-layout), and
// below means scrolling away from the map for every rename. Click a marker,
// type, Enter — the map stays where it is for the next one.
//
// Below the map, "Show or hide in bulk" changes visibility for every marker
// matching a kind and region filter at once (imported settlements start
// DM-only, and unhiding hundreds one by one isn't practical).
export default function MapMarkerEditor({ maps, entries, campaigns }) {
  const [mapId, setMapId] = useState('')
  const [form, setForm] = useState(null)
  const [error, setError] = useState(null)
  const [saving, setSaving] = useState(false)
  const labelRef = useRef(null)

  const map = maps.find((m) => m.id === mapId)
  const { markers, reload } = useMapMarkers(mapId)
  const { regions } = useMapRegions(mapId)
  const mapCampaigns = campaigns.filter((c) => c.world_id === map?.world_id)

  useEffect(() => {
    if (form) {
      labelRef.current?.focus()
      labelRef.current?.select()
    }
  }, [form?.id, form?.x, form?.y]) // eslint-disable-line react-hooks/exhaustive-deps

  function handleMapClick({ x, y }) {
    setForm({ ...emptyForm, x, y })
    setError(null)
  }

  function handleMarkerClick(marker) {
    setForm({
      ...marker,
      kind: marker.kind ?? '',
      entry_id: marker.entry_id ?? '',
      campaign_id: marker.campaign_id ?? '',
    })
    setError(null)
  }

  async function handleMarkerDragEnd(marker, { x, y }) {
    const { error: moveError } = await supabase.from('map_markers').update({ x, y }).eq('id', marker.id)
    if (moveError) {
      setError(moveError.message)
      return
    }
    setForm((current) => (current?.id === marker.id ? { ...current, x, y } : current))
    reload()
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setSaving(true)
    setError(null)

    const payload = {
      map_id: mapId,
      x: form.x,
      y: form.y,
      label: form.label,
      visibility: form.visibility,
      kind: form.kind || null,
      entry_id: form.entry_id || null,
      campaign_id: form.campaign_id || null,
    }

    const { error: saveError } = form.id
      ? await supabase.from('map_markers').update(payload).eq('id', form.id)
      : await supabase.from('map_markers').insert(payload)

    setSaving(false)
    if (saveError) {
      setError(saveError.message)
      return
    }
    setForm(null)
    reload()
  }

  async function handleDelete() {
    if (!confirm('Delete this marker?')) return
    const { error: deleteError } = await supabase.from('map_markers').delete().eq('id', form.id)
    if (deleteError) {
      setError(deleteError.message)
      return
    }
    setForm(null)
    reload()
  }

  return (
    <div className="dm-panel">
      <h2>Map Markers</h2>
      <div className="map-picker">
        <label>
          Map to edit
          <select
            value={mapId}
            onChange={(e) => {
              setMapId(e.target.value)
              setForm(null)
            }}
          >
            <option value="">Choose a map...</option>
            {maps.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        </label>
      </div>

      {map && (
        <>
          <p className="map-edit-hint">
            Click anywhere on the map to add a marker. Drag a marker to reposition it, or click it to
            rename it or change its kind, visibility or link. Hollow dots are DM-only.
          </p>
          <div className="marker-edit-stage">
            <MapViewer
              map={map}
              imageUrl={getMapImageUrl(map.image_path)}
              width={map.image_width}
              height={map.image_height}
              markers={markers}
              selectedMarkerId={form?.id}
              editable
              onMapClick={handleMapClick}
              onMarkerClick={handleMarkerClick}
              onMarkerDragEnd={handleMarkerDragEnd}
            />

            {form && (
              <form onSubmit={handleSubmit} className="marker-form marker-form-floating">
                <label>
                  Label
                  <input
                    ref={labelRef}
                    value={form.label}
                    onChange={(e) => setForm({ ...form, label: e.target.value })}
                    onKeyDown={(e) => e.key === 'Escape' && setForm(null)}
                    required
                  />
                </label>
                <div className="dm-form-row">
                  <label>
                    Visibility
                    <select
                      value={form.visibility}
                      onChange={(e) => setForm({ ...form, visibility: e.target.value })}
                    >
                      <option value="public">Public</option>
                      <option value="dm">DM only</option>
                    </select>
                  </label>
                  <label>
                    Kind
                    <select value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value })}>
                      <option value="">Pin</option>
                      {MARKER_KINDS.map((k) => (
                        <option key={k.value} value={k.value}>
                          {k.label}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                <label>
                  Links to entry
                  <select value={form.entry_id} onChange={(e) => setForm({ ...form, entry_id: e.target.value })}>
                    <option value="">No linked entry</option>
                    {entries.map((entry) => (
                      <option key={entry.id} value={entry.id}>
                        {entry.title}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Campaign
                  <select
                    value={form.campaign_id}
                    onChange={(e) => setForm({ ...form, campaign_id: e.target.value })}
                  >
                    <option value="">General (all campaigns)</option>
                    {mapCampaigns.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </label>
                {error && <p className="status-message error">{error}</p>}
                <div className="dm-form-actions">
                  <button type="submit" disabled={saving}>
                    {form.id ? 'Save' : 'Add marker'}
                  </button>
                  <button type="button" className="secondary" onClick={() => setForm(null)}>
                    Cancel
                  </button>
                  {form.id && (
                    <button type="button" className="danger" onClick={handleDelete}>
                      Delete
                    </button>
                  )}
                </div>
              </form>
            )}
          </div>

          <BulkVisibility markers={markers} regions={regions} onDone={reload} />
        </>
      )}
    </div>
  )
}

const CHUNK = 200

function BulkVisibility({ markers, regions, onDone }) {
  const [kinds, setKinds] = useState(() => new Set(['great', 'city', 'castle', 'town', 'village', '']))
  const [regionId, setRegionId] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState(null)

  const region = regions.find((r) => r.id === regionId)
  const matching = useMemo(
    () =>
      markers.filter(
        (m) => kinds.has(m.kind ?? '') && (!region || pointInPolygon({ x: m.x, y: m.y }, region.points))
      ),
    [markers, kinds, region]
  )
  const hidden = matching.filter((m) => m.visibility === 'dm').length

  const regionOptions = useMemo(() => {
    const top = regions.filter((r) => !r.parent_id || !regions.some((p) => p.id === r.parent_id))
    const byName = (a, b) => a.name.localeCompare(b.name)
    return top
      .sort(byName)
      .flatMap((r) => [
        { r, depth: 0 },
        ...regions.filter((c) => c.parent_id === r.id).sort(byName).map((c) => ({ r: c, depth: 1 })),
      ])
  }, [regions])

  function toggleKind(k) {
    setKinds((prev) => {
      const next = new Set(prev)
      if (next.has(k)) next.delete(k)
      else next.add(k)
      return next
    })
  }

  async function setVisibility(visibility) {
    const ids = matching.filter((m) => m.visibility !== visibility).map((m) => m.id)
    if (!ids.length) return
    const what = visibility === 'public' ? 'public (players will see them)' : 'DM-only'
    if (!confirm(`Make ${ids.length} marker${ids.length === 1 ? '' : 's'} ${what}?`)) return
    setBusy(true)
    setMessage(null)
    for (let i = 0; i < ids.length; i += CHUNK) {
      const { error } = await supabase.from('map_markers').update({ visibility }).in('id', ids.slice(i, i + CHUNK))
      if (error) {
        setBusy(false)
        setMessage(`Stopped after ${i} markers: ${error.message}`)
        onDone()
        return
      }
    }
    setBusy(false)
    setMessage(`${ids.length} marker${ids.length === 1 ? '' : 's'} now ${visibility === 'public' ? 'public' : 'DM-only'}.`)
    onDone()
  }

  if (!markers.length) return null

  return (
    <section className="marker-bulk">
      <h3>Show or hide in bulk</h3>
      <div className="marker-bulk-kinds">
        {[...MARKER_KINDS, { value: '', label: 'Pins' }].map((k) => (
          <label key={k.value || 'pin'} className="checkbox-label">
            <input type="checkbox" checked={kinds.has(k.value)} onChange={() => toggleKind(k.value)} />
            {k.label}
          </label>
        ))}
      </div>
      <label className="marker-bulk-region">
        Inside region
        <select value={regionId} onChange={(e) => setRegionId(e.target.value)}>
          <option value="">Anywhere on the map</option>
          {regionOptions.map(({ r, depth }) => (
            <option key={r.id} value={r.id}>
              {depth ? `   ${r.name}` : r.name}
            </option>
          ))}
        </select>
      </label>
      <p className="status-message">
        {matching.length} marker{matching.length === 1 ? '' : 's'} match: {matching.length - hidden} public,{' '}
        {hidden} DM-only.
      </p>
      <div className="dm-form-actions">
        <button type="button" disabled={busy || !hidden} onClick={() => setVisibility('public')}>
          Make public
        </button>
        <button
          type="button"
          className="secondary"
          disabled={busy || hidden === matching.length}
          onClick={() => setVisibility('dm')}
        >
          Make DM-only
        </button>
      </div>
      {message && <p className="status-message">{message}</p>}
    </section>
  )
}
