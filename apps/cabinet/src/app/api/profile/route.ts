import { readProfile } from '../../../lib/account';
import { handle, json } from '../../../lib/campaigns/http';
import { CampaignError } from '../../../lib/campaigns/rules';

export const dynamic = 'force-dynamic';

export function GET(request: Request) {
  return handle(request, async (actor) => {
    const profile = await readProfile(actor.id);
    if (!profile) throw new CampaignError(401, 'Нужно войти.');
    return json({ profile });
  });
}
