import { notFound } from 'next/navigation';
import { BackLink, CabinetFrame, profileTitle } from '../../../../components/cabinet-frame';
import { CampaignEditor } from '../../../../components/campaign-editor';
import { readProfile } from '../../../../lib/account';
import { pageActor } from '../../../../lib/campaigns/page-actor';
import { CampaignError, statusLabel } from '../../../../lib/campaigns/rules';
import { getCampaign } from '../../../../lib/campaigns/service';

export const dynamic = 'force-dynamic';

export default async function CampaignPage({ params }: { params: Promise<{ id: string }> }) {
  const actor = await pageActor();
  const { id } = await params;
  try {
    const campaign = await getCampaign(actor, id);
    const profile = await readProfile(actor.id);
    const returnTo = actor.role === 'admin' ? `/cabinet/advertisers/${campaign.owner_id}` : '/cabinet';
    const publicLabel = campaign.public_id === null ? campaign.campaign_id : `#${campaign.public_id}`;
    return <CabinetFrame role={actor.role} title={profile ? profileTitle(profile) : actor.email}>
      <BackLink href={returnTo}>{actor.role === 'admin' ? 'К списку кампаний' : 'К кампаниям'}</BackLink>
      <div className="heading">
        <p className="eyebrow">Кампания {publicLabel} · Banner {campaign.width}×{campaign.height}</p>
        <h1>{campaign.name ?? 'Без названия'}</h1>
        <p><span className={campaign.status === 'active' ? 'state active' : 'state'}>{statusLabel(campaign.status)}</span></p>
      </div>
      <CampaignEditor campaign={campaign} returnTo={returnTo} />
    </CabinetFrame>;
  } catch (error) {
    if (error instanceof CampaignError && error.status === 404) notFound();
    throw error;
  }
}
