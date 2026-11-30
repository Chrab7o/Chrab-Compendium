import { useState } from 'react'
import { supabase } from '../../../lib/supabaseClient'
import { fromEraYear, normalizeCalendar, toEraYear } from '../../../lib/chronicle'
import RichTextEditor from '../../RichTextEditor'
import TagGroupPicker from '../../TagGroupPicker'
import EntryPicker from '../sessionplanner/EntryPicker'

export const emptyEvent = {
  id: null,
  kind: 'event',
  title: '',
  summary: '',
  year: 0,
  month: null,
  day: null,
  end_year: null,
  end_month: null,
  end_day: null,
  branch_id: null,
  tags: [],
  campaign_id: null,
  visibility: 'public',
}

const numberOrNull = (v) => (v === '' || v === null || v === undefined ? null : Number(v))

// An age ends before it starts: the same year with an earlier month, or the
// same month with an earlier day. A blank month or day can't be earlier.
function endsBeforeStart(f) {
  const [y, ey] = [Number(f.year) || 0, Number(f.end_year) || 0]
  if (ey !== y) return ey < y
  if (!f.month || !f.end_month || f.end_month !== f.month) return Boolean(f.month && f.end_month && f.end_month < f.month)
  return Boolean(f.day && f.end_day && f.end_day < f.day)
}

// A date (era, year, month, day) in the form's own fields, or in its end_*
// fields when `prefix` is 'end_'. The era only changes how the year is typed.
function DateFields({ legend, prefix = '', form, set, cal }) {
  const year = Number(form[`${prefix}year`]) || 0
  const month = form[`${prefix}month`]
  const { eraIndex, eraYear } = toEraYear(year, cal)
  const monthInfo = cal.months[(month ?? 0) - 1]
  return (
    <fieldset className="dm-form-row chronicle-date-fields">
      {legend && <legend>{legend}</legend>}
      {cal.eras.length > 0 && (
        <label>
          Era
          <select
            value={eraIndex}
            onChange={(e) => set({ [`${prefix}year`]: fromEraYear(Number(e.target.value), eraYear, cal) })}
          >
            {cal.eras.map((era, i) => (
              <option key={i} value={i}>
                {era.name || era.abbr}
              </option>
            ))}
          </select>
        </label>
      )}
      <label>
        Year
        <input
          type="number"
          value={eraYear}
          onChange={(e) => set({ [`${prefix}year`]: fromEraYear(eraIndex, e.target.value, cal) })}
          required
        />
      </label>
      <label>
        Month
        {cal.months.length > 0 ? (
          <select
            value={month ?? ''}
            onChange={(e) => set({ [`${prefix}month`]: numberOrNull(e.target.value), [`${prefix}day`]: null })}
          >
            <option value="">(none)</option>
            {cal.months.map((m, i) => (
              <option key={i} value={i + 1}>
                {m.name}
              </option>
            ))}
          </select>
        ) : (
          <input
            type="number"
            min={1}
            value={month ?? ''}
            onChange={(e) => set({ [`${prefix}month`]: numberOrNull(e.target.value) })}
          />
        )}
      </label>
      <label>
        Day
        <input
          type="number"
          min={1}
          max={monthInfo?.days}
          value={form[`${prefix}day`] ?? ''}
          disabled={!month}
          onChange={(e) => set({ [`${prefix}day`]: numberOrNull(e.target.value) })}
        />
      </label>
    </fieldset>
  )
}

// One event or age. An event is a point on the line; an age is a stretch of
// time with a start and an end that the Chronicle can collapse to one entry or
// expand to what happened inside it. Both have a summary and can link to
// entries. Links are rewritten wholesale on save - there are only ever a
// handful per event.
export default function EventEditor({ event, entries, worldId, calendar, branches, campaigns, onSaved, onCancel }) {
  const cal = normalizeCalendar(calendar)
  const [form, setForm] = useState(() => {
    const start = { ...emptyEvent, ...event }
    // A new age begins as a single year, ready to stretch.
    return start.kind === 'age' && start.end_year == null ? { ...start, end_year: start.year } : start
  })
  const [linked, setLinked] = useState(entries ?? [])
  const [picking, setPicking] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)

  const set = (patch) => setForm((f) => ({ ...f, ...patch }))
  const age = form.kind === 'age'

  async function handleSubmit(e) {
    e.preventDefault()
    if (age && endsBeforeStart(form)) {
      setError('The age ends before it starts.')
      return
    }
    setSaving(true)
    setError(null)
    const payload = {
      world_id: worldId,
      kind: form.kind,
      title: form.title.trim(),
      summary: form.summary || null,
      year: Number(form.year) || 0,
      month: numberOrNull(form.month),
      day: form.month ? numberOrNull(form.day) : null,
      end_year: age ? Number(form.end_year) || 0 : null,
      end_month: age ? numberOrNull(form.end_month) : null,
      end_day: age && form.end_month ? numberOrNull(form.end_day) : null,
      branch_id: form.branch_id || null,
      tags: form.tags ?? [],
      campaign_id: form.campaign_id || null,
      visibility: form.visibility,
    }
    const { data, error: saveError } = form.id
      ? await supabase.from('chronicle_events').update(payload).eq('id', form.id).select().single()
      : await supabase.from('chronicle_events').insert(payload).select().single()
    if (saveError) {
      setSaving(false)
      setError(saveError.message)
      return
    }
    const { error: clearError } = await supabase.from('chronicle_event_entries').delete().eq('event_id', data.id)
    const rows = linked.map((entry) => ({ event_id: data.id, entry_id: entry.id }))
    const { error: linkError } = rows.length
      ? await supabase.from('chronicle_event_entries').insert(rows)
      : { error: null }
    setSaving(false)
    if (clearError || linkError) {
      setError((clearError ?? linkError).message)
      return
    }
    onSaved(data)
  }

  return (
    <form className="dm-form chronicle-event-form" onSubmit={handleSubmit}>
      <div className="dm-form-row">
        <label>
          Kind
          <select
            value={form.kind}
            onChange={(e) => set({ kind: e.target.value, end_year: form.end_year ?? form.year })}
          >
            <option value="event">Event</option>
            <option value="age">Age (a span of time)</option>
          </select>
        </label>
        <label>
          Title
          <input value={form.title} onChange={(e) => set({ title: e.target.value })} required />
        </label>
      </div>

      <DateFields legend={age ? 'Starts' : 'Date'} form={form} set={set} cal={cal} />
      {age && <DateFields legend="Ends" prefix="end_" form={form} set={set} cal={cal} />}

      <div className="dm-form-row">
        <label>
          Line
          <select value={form.branch_id ?? ''} onChange={(e) => set({ branch_id: e.target.value || null })}>
            <option value="">Canon</option>
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Campaign
          <select value={form.campaign_id ?? ''} onChange={(e) => set({ campaign_id: e.target.value || null })}>
            <option value="">Every campaign</option>
            {campaigns.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <label className="tag-checklist-item">
          <input
            type="checkbox"
            checked={form.visibility === 'dm'}
            onChange={(e) => set({ visibility: e.target.checked ? 'dm' : 'public' })}
          />
          DM only
        </label>
      </div>

      <fieldset className="tag-checklist">
        <legend>Tags (Region tags drive the Chronicle's filter)</legend>
        <TagGroupPicker value={form.tags} onChange={(tags) => set({ tags })} showRequired={false} />
      </fieldset>

      {/* Not a <label>: a tap anywhere in it would click the editor's Format toggle. */}
      <div className="dm-form-field">
        <span>What happened</span>
        <RichTextEditor key={form.id ?? 'new'} content={form.summary ?? ''} onChange={(summary) => set({ summary })} />
      </div>

      <fieldset className="tag-checklist chronicle-rows">
        <legend>Linked entries</legend>
        {linked.length > 0 && (
          <ul className="dm-list">
            {linked.map((entry) => (
              <li key={entry.id}>
                <span>{entry.title}</span>
                <div className="dm-list-actions">
                  <button
                    type="button"
                    className="secondary"
                    onClick={() => setLinked((l) => l.filter((x) => x.id !== entry.id))}
                  >
                    Unlink
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
        {picking ? (
          <EntryPicker
            campaignId={form.campaign_id}
            onSelect={(entry) => {
              setLinked((l) => (l.some((x) => x.id === entry.id) ? l : [...l, entry]))
              setPicking(false)
            }}
            onCancel={() => setPicking(false)}
          />
        ) : (
          <button type="button" className="secondary" onClick={() => setPicking(true)}>
            + Link an entry
          </button>
        )}
      </fieldset>

      {error && <p className="status-message error">{error}</p>}
      <div className="dm-form-actions">
        <button type="submit" disabled={saving}>
          {form.id ? 'Save changes' : 'Add to the Chronicle'}
        </button>
        <button type="button" className="secondary" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  )
}
