import { readProfile } from '../../../lib/account';
import { pageActor } from '../../../lib/campaigns/page-actor';
import { BalanceBadge, CabinetFrame, ProfileFacts, profileTitle } from '../../../components/cabinet-frame';

export const dynamic = 'force-dynamic';

export default async function ProfilePage() {
  const actor = await pageActor();
  const profile = await readProfile(actor.id);
  if (!profile) return null;
  return <CabinetFrame role={actor.role} title={profileTitle(profile)}>
    <div className="overview">
      <div className="heading"><p className="eyebrow">Мой профиль</p><h1>{profileTitle(profile)}</h1></div>
      {profile.balance_usd !== null && <BalanceBadge amount={profile.balance_usd} />}
    </div>
    <ProfileFacts profile={profile} />
  </CabinetFrame>;
}
