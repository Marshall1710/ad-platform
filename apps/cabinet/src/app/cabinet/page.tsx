import { readProfile } from '../../lib/account';
import { pageActor } from '../../lib/campaigns/page-actor';
import { listCampaigns, listUsers } from '../../lib/campaigns/service';
import { BalanceBadge, CabinetFrame, profileTitle } from '../../components/cabinet-frame';
import { CampaignList } from '../../components/campaign-list';
import { CreateCampaignButton } from '../../components/create-campaign-button';
import { UserTable } from '../../components/user-table';

export const dynamic = 'force-dynamic';

export default async function CabinetPage() {
  const actor = await pageActor();
  const profile = await readProfile(actor.id);
  const title = profile ? profileTitle(profile) : actor.email;
  if (actor.role === 'admin') {
    const users = await listUsers(actor);
    return <CabinetFrame role="admin" title={title}>
      <div className="heading"><h1>Пользователи</h1></div>
      <UserTable users={users} />
    </CabinetFrame>;
  }
  const campaigns = await listCampaigns(actor, null);
  return <CabinetFrame role="advertiser" title={title}>
    <div className="overview">
      <div className="heading"><h1>Кампании</h1></div>
      <BalanceBadge amount={profile?.balance_usd ?? '0.00'} />
    </div>
    <div className="panel-head"><CreateCampaignButton /></div>
    <CampaignList campaigns={campaigns} title="Все кампании" />
  </CabinetFrame>;
}
