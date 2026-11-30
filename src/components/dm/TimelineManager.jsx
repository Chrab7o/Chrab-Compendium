import { useState } from 'react'
import { supabase } from '../../lib/supabaseClient'
import { useMaps } from '../../hooks/useMaps'

const emptyForm = {
  id: null,
  name: '',
  slug: '',
  description: '',
  world_id: '',
  sort_order: 0,
  map_ids: [],
  campaign_ids: [],
}

function slugify(name) {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
}

// Timelines: a world's eras. Each lists the maps the world page offers for it
// (in order: the first is where it opens) and the
// campaigns played in it (picking one of those campaigns on the world page
// narrows the timeline picker to its timelines).
export default function TimelineManager({ timelines, campaigns, worlds, onChange }) {
  const [form, setForm] = useState(emptyForm)
  const [error, setError] = useState(null)
  const [saving, setSaving] = useState(false)
  const { maps } = useMaps()

  const formWorldId = form.world_id || worlds[0]?.id
  const worldMaps = maps.filter((m) => m.world_id === formWorldId)
  const worldCampaigns = campaigns.filter((c) => c.world_id === formWorldId)
  const mapsById = new Map(maps.map((m) => [m.id, m]))
  const pickedMaps = form.map_ids.map((id) => mapsById.get(id)).filter(Boolean)
  const unpickedMaps = worldMaps.filter((m) => !form.map_ids.includes(m.id))

  function startEdit(timeline) {
    setForm({
      ...emptyForm,
      ...timeline,
      description: timeline.description ?? '',
      map_ids: timeline.map_ids ?? [],
      campaign_ids: timeline.campaign_ids ?? [],
    })
    setError(null)
  }

  function resetForm() {
    setForm(emptyForm)
    setError(null)
  }

  function moveMap(index, delta) {
    const ids = pickedMaps.map((m) => m.id)
    const target = index + delta
    if (target < 0 || target >= ids.length) return
    ;[ids[index], ids[target]] = [ids[target], ids[index]]
    setForm({ ...form, map_ids: ids })
  }

  function toggleCampaign(id) {
    const has = form.campaign_ids.includes(id)
    setForm({
      ...form,
      campaign_ids: has ? form.campaign_ids.filter((c) => c !== id) : [...form.campaign_ids, id],
    })
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setSaving(true)
    setError(null)

    // Only this world's maps and campaigns: switching the world mid-edit
    // would otherwise leave the old world's picks behind.
    const payload = {
      name: form.name,
      slug: form.slug || slugify(form.name),
      description: form.description || null,
      world_id: formWorldId,
      sort_order: Number(form.sort_order) || 0,
      map_ids: pickedMaps.filter((m) => m.world_id === formWorldId).map((m) => m.id),
      campaign_ids: form.campaign_ids.filter((id) => worldCampaigns.some((c) => c.id === id)),
    }

    const { error: saveError } = form.id
      ? await supabase.from('timelines').update(payload).eq('id', form.id)
      : await supabase.from('timelines').insert(payload)

    setSaving(false)
    if (saveError) {
      setError(saveError.message)
      return
    }
    resetForm()
    onChange()
  }

  async function handleDelete(id) {
    if (!confirm('Delete this timeline? Its maps and campaigns are kept.')) return
    const { error: deleteError } = await supabase.from('timelines').delete().eq('id', id)
    if (deleteError) setError(deleteError.message)
    else onChange()
  }

  return (
    <div className="dm-panel">
      <h2>Timelines</h2>
      <p className="map-edit-hint">
        A world's eras. The world page opens a timeline on its first map; the others are
        reached through linked regions. Picking a campaign there narrows the timelines to the
        ones it's played in.
      </p>
      <form onSubmit={handleSubmit} className="dm-form">
        <label>
          Name
          <input
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            required
          />
        </label>
        <label>
          Slug (auto-generated if left blank)
          <input
            value={form.slug}
            onChange={(e) => setForm({ ...form, slug: e.target.value })}
            placeholder={slugify(form.name)}
          />
        </label>
        <label>
          World
          <select
            value={formWorldId ?? ''}
            onChange={(e) =>
              setForm({ ...form, world_id: e.target.value, map_ids: [], campaign_ids: [] })
            }
            required
          >
            {worlds.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Order (lower comes first in the picker)
          <input
            type="number"
            value={form.sort_order}
            onChange={(e) => setForm({ ...form, sort_order: e.target.value })}
          />
        </label>

        <fieldset className="timeline-fieldset">
          <legend>Maps (the first is where the timeline opens)</legend>
          {pickedMaps.length === 0 && (
            <p className="map-edit-hint">None yet: the world page will offer every map.</p>
          )}
          <ol className="timeline-map-list">
            {pickedMaps.map((m, i) => (
              <li key={m.id}>
                <span>{m.name}</span>
                <div className="dm-list-actions">
                  <button
                    type="button"
                    className="secondary"
                    onClick={() => moveMap(i, -1)}
                    disabled={i === 0}
                    aria-label={`Move ${m.name} up`}
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    className="secondary"
                    onClick={() => moveMap(i, 1)}
                    disabled={i === pickedMaps.length - 1}
                    aria-label={`Move ${m.name} down`}
                  >
                    ↓
                  </button>
                  <button
                    type="button"
                    className="danger"
                    onClick={() =>
                      setForm({ ...form, map_ids: form.map_ids.filter((id) => id !== m.id) })
                    }
                  >
                    Remove
                  </button>
                </div>
              </li>
            ))}
          </ol>
          {unpickedMaps.length > 0 && (
            <select
              value=""
              onChange={(e) =>
                e.target.value && setForm({ ...form, map_ids: [...form.map_ids, e.target.value] })
              }
              aria-label="Add a map"
            >
              <option value="">Add a map…</option>
              {unpickedMaps.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          )}
        </fieldset>

        <fieldset className="timeline-fieldset">
          <legend>Campaigns played in this timeline</legend>
          {worldCampaigns.length === 0 && (
            <p className="map-edit-hint">No campaigns in this world yet.</p>
          )}
          {worldCampaigns.map((c) => (
            <label key={c.id} className="timeline-checkbox">
              <input
                type="checkbox"
                checked={form.campaign_ids.includes(c.id)}
                onChange={() => toggleCampaign(c.id)}
              />
              {c.name}
            </label>
          ))}
        </fieldset>

        <label>
          Description
          <textarea
            value={form.description ?? ''}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            rows={3}
          />
        </label>
        {error && <p className="status-message error">{error}</p>}
        <div className="dm-form-actions">
          <button type="submit" disabled={saving}>
            {form.id ? 'Save changes' : 'Add timeline'}
          </button>
          {form.id && (
            <button type="button" className="secondary" onClick={resetForm}>
              Cancel
            </button>
          )}
        </div>
      </form>

      <ul className="dm-list">
        {timelines.map((t) => (
          <li key={t.id}>
            <span>{t.name}</span>
            <span className="dm-list-meta">
              {worlds.find((w) => w.id === t.world_id)?.name} ·{' '}
              {(t.map_ids ?? []).filter((id) => mapsById.has(id)).length} maps ·{' '}
              {(t.campaign_ids ?? [])
                .map((id) => campaigns.find((c) => c.id === id)?.name)
                .filter(Boolean)
                .join(', ') || 'no campaigns'}
            </span>
            <div className="dm-list-actions">
              <button type="button" onClick={() => startEdit(t)}>
                Edit
              </button>
              <button type="button" className="danger" onClick={() => handleDelete(t.id)}>
                Delete
              </button>
            </div>
          </li>
        ))}
        {timelines.length === 0 && <li className="status-message">No timelines yet.</li>}
      </ul>
    </div>
  )
}
