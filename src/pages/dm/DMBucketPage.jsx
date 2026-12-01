import { useEffect, useRef, useState } from 'react'
import { supabase } from '../../lib/supabaseClient'
import './DMBucketPage.css'

// The thought bucket (table dm_thoughts): type whatever you're thinking and
// submit. Nothing is organised here; the lab's scripts/bucket.mjs pulls the
// thoughts and chops them up later. Each submit inserts its own row, so
// nothing can be overwritten by another open tab.
const DRAFT_KEY = 'dm-bucket-draft'
const MAX = 20000

const readDraft = () => {
  try { return localStorage.getItem(DRAFT_KEY) ?? '' } catch { return '' }
}
const writeDraft = (v) => {
  try { v ? localStorage.setItem(DRAFT_KEY, v) : localStorage.removeItem(DRAFT_KEY) } catch { /* private mode */ }
}

export default function DMBucketPage() {
  const [text, setText] = useState(readDraft)
  const [recent, setRecent] = useState(null)
  const [waiting, setWaiting] = useState(null)
  const [saving, setSaving] = useState(false)
  const [note, setNote] = useState(null) // { ok, text }
  const box = useRef(null)

  async function load() {
    const [list, count] = await Promise.all([
      supabase.from('dm_thoughts').select('id,body,created_at,pulled_at').order('created_at', { ascending: false }).limit(15),
      supabase.from('dm_thoughts').select('id', { count: 'exact', head: true }).is('pulled_at', null),
    ])
    if (list.error) return setNote({ ok: false, text: `Couldn’t load the bucket: ${list.error.message}` })
    setRecent(list.data)
    setWaiting(count.count ?? 0)
  }

  useEffect(() => { load() }, [])

  async function submit() {
    const body = text.trim()
    if (!body || saving) return
    setSaving(true)
    setNote(null)
    const { error } = await supabase.from('dm_thoughts').insert({ body })
    setSaving(false)
    if (error) return setNote({ ok: false, text: `Couldn’t save (your text is still here): ${error.message}` })
    setText('')
    writeDraft('')
    setNote({ ok: true, text: 'Kept.' })
    box.current?.focus()
    load()
  }

  return (
    <section className="page bucket-page">
      <div className="view-header">
        <h1>Thought Bucket</h1>
      </div>
      <textarea
        ref={box}
        className="bucket-box"
        value={text}
        maxLength={MAX}
        autoFocus
        placeholder="What are you thinking?"
        onChange={(e) => { setText(e.target.value); writeDraft(e.target.value) }}
        onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); submit() } }}
      />
      <div className="bucket-row">
        <button type="button" className="button-link" disabled={saving || !text.trim()} onClick={submit}>
          {saving ? 'Saving…' : 'Submit'}
        </button>
        {note && <span className={`status-message${note.ok ? '' : ' error'}`}>{note.text}</span>}
      </div>
      {recent && (
        <details className="bucket-recent">
          <summary>{waiting} waiting to be processed</summary>
          <ul>
            {recent.map((t) => (
              <li key={t.id} className={t.pulled_at ? 'pulled' : ''}>
                <time>{new Date(t.created_at).toLocaleString()}</time>
                {t.body}
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  )
}
