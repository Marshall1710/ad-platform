import { notFound, redirect } from 'next/navigation';
import { CabinetFrame, ProfileFacts, profileTitle, BalanceBadge, BackLink } from '../../../../components/cabinet-frame';
import { CampaignList } from '../../../../components/campaign-list';
import { CreateCampaignButton } from '../../../../components/create-campaign-button';
import { TopUpForm } from '../../../../components/top-up-form';
import { pageActor } from '../../../../lib/campaigns/page-actor';
import { CampaignError } from '../../../../lib/campaigns/rules';
import { describeAdvertiser, listCampaigns } from '../../../../lib/campaigns/service';
import { readProfile } from '../../../../lib/account';

export const dynamic = 'force-dynamic';

export default async function AdvertiserCampaignsPage({ params }: { params: Promise<{ ownerId: string }> }) {
  const actor = await pageActor();
  if (actor.role !== 'admin') redirect('/cabinet');
  const { ownerId } = await params;
  try {
    const owner = await describeAdvertiser(actor, ownerId);
    const campaigns = await listCampaigns(actor, owner.id);
    const admin = await readProfile(actor.id);
    return <CabinetFrame role="admin" title={admin ? profileTitle(admin) : actor.email}>
      <BackLink href="/cabinet">К списку пользователей</BackLink>
      <div className="overview">
        <div className="heading">
          <p className="eyebrow">Рекламодатель #{owner.user_id ?? '—'}</p>
          <h1>{profileTitle(owner)}</h1>
        </div>
        <BalanceBadge amount={owner.balance_usd ?? '0.00'} />
      </div>
      <TopUpForm userId={owner.id} />
      <ProfileFacts profile={owner} />
      <div className="panel-head"><CreateCampaignButton ownerId={owner.id} /></div>
      <CampaignList campaigns={campaigns} title="Кампании рекламодателя" />
    </CabinetFrame>;
  } catch (error) {
    if (error instanceof CampaignError && error.status === 404) notFound();
    throw error;
  }
}
