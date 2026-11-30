import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { filterEvents, isAge, layoutChronicle } from '../../lib/chronicle'
import ChronicleEventPanel from './ChronicleEventPanel'
import ChronicleFilters from './ChronicleFilters'
import ChronicleView from './ChronicleView'

// Which ages the visitor collapsed, kept in this browser. Remembering the
// collapsed ones (not the expanded) is what makes a new age start expanded.
const COLLAPSED_KEY = 'chronicle-collapsed-ages'

function loadCollapsed() {
  try {
    const ids = JSON.parse(localStorage.getItem(COLLAPSED_KEY) ?? '[]')
    return new Set(Array.isArray(ids) ? ids : [])
  } catch {
    return new Set()
  }
}

function saveCollapsed(ids) {
  try {
    localStorage.setItem(COLLAPSED_KEY, JSON.stringify([...ids]))
  } catch {
    // Private window or blocked storage: it just won't be remembered.
  }
}

const emptyFilters = { regionSelections: {}, hiddenBranchIds: new Set(), canonOnly: false, spacing: 'even' }

// Filters, the line itself and the selected event's panel - the whole
// Chronicle for one world. The public page and the DM page's preview both
// render this; the DM page opens its editor instead of the panel.
export default function ChronicleBoard({
  events,
  branches,
  entriesByEvent,
  calendar,
  campaignId,
  selectedId,
  onSelect,
  showPanel = true,
}) {
  const [filters, setFilters] = useState(emptyFilters)
  // Ages start expanded; the ones the visitor collapsed are remembered.
  const [collapsedAgeIds, setCollapsedAgeIds] = useState(loadCollapsed)
  const ages = useMemo(() => events.filter(isAge), [events])
  const expandedAgeIds = useMemo(
    () => new Set(ages.filter((a) => !collapsedAgeIds.has(a.id)).map((a) => a.id)),
    [ages, collapsedAgeIds]
  )
  function changeCollapsed(update) {
    setCollapsedAgeIds((prev) => {
      const next = update(prev)
      saveCollapsed(next)
      return next
    })
  }
  const toggleAge = (id) =>
    changeCollapsed((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  // The drawing fills the board's width, so titles get the room the page has.
  const boardRef = useRef(null)
  const [fit, setFit] = useState(0)
  useLayoutEffect(() => {
    const board = boardRef.current
    if (!board) return undefined
    const measure = () => setFit(Math.floor(board.clientWidth))
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(board)
    return () => observer.disconnect()
  }, [])

  const layout = useMemo(() => {
    const { placed, shownBranches } = filterEvents(events, branches, { ...filters, campaignId, entriesByEvent, expandedAgeIds })
    return layoutChronicle({ placed, branches, shownBranches, calendar, spacing: filters.spacing, fit })
  }, [events, branches, entriesByEvent, calendar, campaignId, filters, expandedAgeIds, fit])

  const selected = selectedId ? events.find((e) => e.id === selectedId) : null

  return (
    <div className="chronicle-board" ref={boardRef}>
      <ChronicleFilters filters={filters} onChange={setFilters} branches={branches} />
      {ages.length > 0 && (
        <div className="entry-search-controls chronicle-filters">
          <div className="entry-search-group">
            <span className="entry-search-group-label">Ages</span>
            <div className="entry-search-chips" role="group" aria-label="Ages">
              <button
                type="button"
                className="chip"
                onClick={() => changeCollapsed(() => new Set())}
              >
                Expand all
              </button>
              <button type="button" className="chip" onClick={() => changeCollapsed(() => new Set(ages.map((a) => a.id)))}>
                Collapse all
              </button>
            </div>
          </div>
        </div>
      )}
      <ChronicleView
        layout={layout}
        calendar={calendar}
        branches={branches}
        selectedId={selectedId}
        onSelect={(id) => onSelect(id === selectedId ? null : id)}
        onToggleAge={toggleAge}
      />
      {showPanel && selected && (
        <ChronicleEventPanel
          event={selected}
          calendar={calendar}
          branches={branches}
          entries={entriesByEvent.get(selected.id) ?? []}
          onClose={() => onSelect(null)}
        />
      )}
    </div>
  )
}
