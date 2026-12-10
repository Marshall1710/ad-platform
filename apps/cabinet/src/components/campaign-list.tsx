import Link from 'next/link';
import { campaignAddress, statusLabel, type CampaignJson } from '../lib/campaigns/rules';

export function CampaignList({ campaigns, title }: { campaigns: CampaignJson[]; title: string }) {
  return <section className="panel" aria-label={title}>
    <div className="panel-head"><h2>{title} <span className="small muted">· {campaigns.length}</span></h2></div>
    {campaigns.length === 0 ? <div className="empty"><h2>Кампаний пока нет</h2><p className="muted">Создайте первую кампанию, чтобы настроить ставку и добавить баннер.</p></div> : <div className="table-wrap"><table>
      <thead><tr><th scope="col">Кампания</th><th scope="col">Статус</th><th scope="col">Модель</th><th scope="col">Ставка</th></tr></thead>
      <tbody>
        {campaigns.map((campaign) => <tr key={campaign.campaign_id}>
          <td><Link href={`/cabinet/campaigns/${campaignAddress(campaign)}`}>{campaign.name ?? 'Без названия'}</Link></td>
          <td><span className={campaign.status === 'active' ? 'state active' : 'state'}>{statusLabel(campaign.status)}</span></td>
          <td>{campaign.payment_model ?? '—'}</td>
          <td>{campaign.bid_usd ?? '—'}</td>
        </tr>)}
      </tbody>
    </table></div>}
  </section>;
}
