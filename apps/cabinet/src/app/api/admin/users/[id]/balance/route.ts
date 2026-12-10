import { topUpAdvertiser } from '../../../../../../lib/account';
import { readJson } from '../../../../../../lib/campaigns/form';
import { handle, json } from '../../../../../../lib/campaigns/http';

export const dynamic = 'force-dynamic';

export function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  return handle(request, async (actor) => {
    const body = await readJson(request);
    const { id } = await context.params;
    return json(await topUpAdvertiser(actor, id, body.amount));
  });
}
