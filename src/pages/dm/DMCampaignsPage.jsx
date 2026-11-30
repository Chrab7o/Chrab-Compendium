import { useCampaignContext } from '../../contexts/CampaignContext'
import { useWorlds } from '../../hooks/useWorlds'
import CampaignManager from '../../components/dm/CampaignManager'
import TimelineManager from '../../components/dm/TimelineManager'

export default function DMCampaignsPage() {
  const { campaigns, timelines, reload } = useCampaignContext()
  const { worlds } = useWorlds()

  return (
    <section className="page">
      <div className="view-header">
        <h1>Campaigns &amp; Timelines</h1>
      </div>
      <CampaignManager campaigns={campaigns} worlds={worlds} onChange={reload} />
      <TimelineManager
        timelines={timelines}
        campaigns={campaigns}
        worlds={worlds}
        onChange={reload}
      />
    </section>
  )
}
