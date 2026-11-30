import { useLayoutEffect, useRef } from 'react'
import { formatDate, formatDateRange, formatYear } from '../../lib/chronicle'

// Titles are clipped to the room the layout leaves beside each node; the
// full title is in the panel, the node's tooltip and its aria-label. Room is
// in px, turned into characters at the title font's rough average width.
const TITLE_CHAR_PX = 9.5

// Where a node's title and date sit.
const LABELS = {
  vertical: {
    title: { x: 18, y: -2, textAnchor: 'start' },
    date: { x: 16, y: 14, textAnchor: 'start' },
  },
  horizontal: {
    title: { x: 0, y: -16, textAnchor: 'middle' },
    date: { x: 0, y: 26, textAnchor: 'middle' },
  },
}

function clip(text, max) {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text
}

// The chevron inside an age's node: right when collapsed, down on its start
// when expanded, up on its end (both mean "collapse").
function chevron(expanded, part) {
  if (!expanded) return 'M -2 -4 L 2 0 L -2 4'
  return part === 'end' ? 'M -4 2 L 0 -2 L 4 2' : 'M -4 -2 L 0 2 L 4 -2'
}

// What an entry's date reads as under it: an age shows its range, and the
// closing item of an expanded age just its end.
function dateLabel(event, part, calendar) {
  if (part === 'end') return formatDate({ year: event.end_year, month: event.end_month, day: event.end_day }, calendar)
  return formatDateRange(event, calendar)
}

// Paints a layout from layoutChronicle (lib/chronicle.js): canon down the
// middle (or across it, horizontal), each branch on its own lane curving off
// at its split and back at its rejoin. The layout decides every coordinate.
// An age is a round node like an event's, with a chevron in it that expands it
// into a highlighted stretch of the line (onToggleAge) or collapses it back to
// one entry.
export default function ChronicleView({ layout, calendar, branches, selectedId, onSelect, onToggleAge }) {
  const branchById = new Map(branches.map((b) => [b.id, b]))
  const vertical = layout.orientation === 'vertical'
  const labels = LABELS[layout.orientation]
  const scrollRef = useRef(null)

  // Vertical, canon is the middle of the drawing: when the box is narrower
  // than that (a phone), open it scrolled to canon rather than to the
  // year axis at its left edge.
  useLayoutEffect(() => {
    const box = scrollRef.current
    if (box && vertical) box.scrollLeft = (box.scrollWidth - box.clientWidth) / 2
  }, [vertical, layout.width])

  if (layout.nodes.length === 0) {
    return <p className="status-message">Nothing on the Chronicle matches.</p>
  }

  function keySelect(e, id) {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      onSelect(id)
    }
  }

  return (
    <div className="chronicle-scroll" ref={scrollRef}>
      <svg
        className="chronicle-svg"
        width={layout.width}
        height={layout.height}
        viewBox={`0 0 ${layout.width} ${layout.height}`}
        role="group"
        aria-label="Chronicle"
      >
        <line className="chronicle-axis" {...layout.axis} />
        {layout.ticks.map((t) => (
          <g key={`${t.year}-${t.x}-${t.y}`} className={t.node ? 'chronicle-tick is-entry' : 'chronicle-tick'} transform={`translate(${t.x} ${t.y})`}>
            {vertical ? (
              <>
                <line x1={-5} x2={5} y1={0} y2={0} />
                <text x={-10} y={4} textAnchor="end">
                  {formatYear(t.year, calendar)}
                </text>
              </>
            ) : (
              <>
                <line x1={0} x2={0} y1={-5} y2={5} />
                <text x={0} y={20} textAnchor="middle">
                  {formatYear(t.year, calendar)}
                </text>
              </>
            )}
          </g>
        ))}

        {layout.breaks.map((b) => (
          <g key={`${b.x1}-${b.y1}`} className="chronicle-break">
            <line className="chronicle-break-line" x1={b.x1} y1={b.y1} x2={b.x2} y2={b.y2} />
            <g transform={`translate(${b.axisX} ${b.axisY})`}>
              <path d={vertical ? 'M -7 -6 L 7 -10 M -7 2 L 7 -2' : 'M -6 7 L -2 -7 M 2 7 L 6 -7'} />
              <text x={vertical ? -10 : 0} y={vertical ? 4 : 22} textAnchor={vertical ? 'end' : 'middle'}>
                {`${Math.round(b.years).toLocaleString()} yrs`}
              </text>
            </g>
          </g>
        ))}

        {layout.lines.map((line) => (
          <path
            key={line.id ?? 'canon'}
            d={line.path}
            className={line.id ? 'chronicle-line is-branch' : 'chronicle-line is-canon'}
            style={line.color ? { stroke: line.color } : undefined}
          >
            <title>{line.id ? branchById.get(line.id)?.name : 'Canon'}</title>
          </path>
        ))}

        {layout.spans.map((span) => (
          <line
            key={span.id}
            className="chronicle-age-span"
            x1={span.x1}
            y1={span.y1}
            x2={span.x2}
            y2={span.y2}
            style={branchById.get(span.branch_id)?.color ? { stroke: branchById.get(span.branch_id).color } : undefined}
          />
        ))}

        {layout.nodes.map(({ event, x, y, muted, room, part, expanded }) => {
          const age = event.kind === 'age'
          const title = part === 'end' ? `End of ${event.title}` : event.title
          const date = dateLabel(event, part, calendar)
          const branch = event.branch_id ? branchById.get(event.branch_id) : null
          const selected = event.id === selectedId
          const classes = [
            'chronicle-node',
            age ? 'is-age' : 'is-event',
            muted && 'is-muted',
            selected && 'is-selected',
            event.visibility === 'dm' && 'is-dm',
          ]
            .filter(Boolean)
            .join(' ')
          return (
            <g
              key={`${event.id}-${part ?? 'one'}`}
              className={classes}
              transform={`translate(${x} ${y})`}
              role="button"
              tabIndex={0}
              aria-pressed={selected}
              aria-label={`${title}, ${date}`}
              onClick={() => onSelect(event.id)}
              onKeyDown={(e) => keySelect(e, event.id)}
            >
              {!age && <circle r={selected ? 9 : 7} style={branch?.color ? { stroke: branch.color } : undefined} />}
              <title>{title}</title>
              <text className="chronicle-node-title" {...labels.title}>
                {clip(title, Math.max(8, Math.floor(room / TITLE_CHAR_PX)))}
              </text>
              <text className="chronicle-node-date" {...labels.date}>
                {date}
              </text>
              {age && (
                <g
                  className="chronicle-age-toggle"
                  role="button"
                  tabIndex={0}
                  aria-expanded={Boolean(expanded)}
                  aria-label={`${expanded ? 'Collapse' : 'Expand'} ${event.title}`}
                  onClick={(e) => {
                    e.stopPropagation()
                    onToggleAge(event.id)
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      e.stopPropagation()
                      onToggleAge(event.id)
                    }
                  }}
                >
                  <title>{expanded ? 'Collapse this age' : 'Expand this age'}</title>
                  <circle r={selected ? 12 : 10} style={branch?.color ? { stroke: branch.color } : undefined} />
                  <path d={chevron(expanded, part)} />
                </g>
              )}
            </g>
          )
        })}
      </svg>
    </div>
  )
}
