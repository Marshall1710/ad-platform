import { campaignId, handle, json } from '../../../../../../lib/campaigns/http';
import { sampleBanner } from '../../../../../../lib/campaigns/service';

export const dynamic = 'force-dynamic';

export function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  return handle(request, async (actor) => json(await sampleBanner(actor, await campaignId(context))));
}
