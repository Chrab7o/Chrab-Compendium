import { Link } from 'react-router-dom'

// Quick links under the world map: every entry tagged home-page for the picked
// campaign, or for each of the world's campaigns when none is picked (then
// named with its campaign). Each link opens the entry.
export default function CampaignQuickLinks({ campaigns, homes }) {
  const links = campaigns.flatMap((c) =>
    (homes.get(c.id) ?? []).map((entry) => ({ entry, campaign: campaigns.length > 1 ? c.name : null }))
  )
  // An entry shared by several campaigns shows once.
  const seen = new Set()
  const unique = links.filter(({ entry }) => !seen.has(entry.id) && seen.add(entry.id))
  if (!unique.length) return null
  return (
    <nav className="campaign-quick-links" aria-label="Quick links">
      <span className="campaign-quick-links-label">Quick links</span>
      {unique.map(({ entry, campaign }) => (
        <Link key={entry.id} to={`/entry/${entry.id}`} className="chip">
          {entry.title}
          {campaign && <span className="campaign-quick-links-campaign"> · {campaign}</span>}
          {entry.visibility === 'dm' && <span className="badge badge-dm">DM</span>}
        </Link>
      ))}
    </nav>
  )
}
