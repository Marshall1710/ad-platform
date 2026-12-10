import { afterAll, beforeAll, expect, test } from 'vitest';
import { PostgreSqlContainer, type StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import pg from 'pg';

const origin = 'http://127.0.0.1:3000';
const legacyCampaignId = '11111111-1111-4111-8111-111111111111';
const { Pool } = pg;
let container: StartedPostgreSqlContainer;
let pool: pg.Pool;
let authRoute: typeof import('../../apps/cabinet/src/app/api/auth/[...all]/route');
let campaignsRoute: typeof import('../../apps/cabinet/src/app/api/campaigns/route');
let campaignRoute: typeof import('../../apps/cabinet/src/app/api/campaigns/[id]/route');
let sampleRoute: typeof import('../../apps/cabinet/src/app/api/campaigns/[id]/creative/sample/route');
let profileRoute: typeof import('../../apps/cabinet/src/app/api/profile/route');
let balanceRoute: typeof import('../../apps/cabinet/src/app/api/admin/users/[id]/balance/route');
let createAdmin: typeof import('../../apps/cabinet/src/lib/create-admin').createAdmin;

beforeAll(async () => {
  container = await new PostgreSqlContainer('postgres:18-alpine').start();
  const databaseUrl = container.getConnectionUri();
  const setup = new Pool({ connectionString: databaseUrl });
  await setup.query(readFileSync('apps/cabinet/migrations/001_auth.sql', 'utf8'));
  await setup.query(readFileSync('apps/cabinet/migrations/002_campaigns.sql', 'utf8'));
  await setup.query(`create table if not exists schema_migrations (version text primary key, applied_at timestamptz not null default now())`);
  await setup.query(`insert into schema_migrations(version) values ('001_auth'), ('002_campaigns')`);
  await setup.query(`insert into "user" (id, name, email, "emailVerified", role) values ('legacy-user', 'legacy@example.com', 'legacy@example.com', false, 'advertiser')`);
  await setup.query(`insert into campaign (campaign_id, owner_id, status) values ($1, 'legacy-user', 'created')`, [legacyCampaignId]);
  await setup.end();
  migrate(databaseUrl);
  migrate(databaseUrl);
  process.env.DATABASE_URL = databaseUrl;
  process.env.BETTER_AUTH_URL = origin;
  process.env.BETTER_AUTH_SECRET = 'test-secret-longer-than-thirty-two-characters';
  authRoute = await import('../../apps/cabinet/src/app/api/auth/[...all]/route');
  campaignsRoute = await import('../../apps/cabinet/src/app/api/campaigns/route');
  campaignRoute = await import('../../apps/cabinet/src/app/api/campaigns/[id]/route');
  sampleRoute = await import('../../apps/cabinet/src/app/api/campaigns/[id]/creative/sample/route');
  profileRoute = await import('../../apps/cabinet/src/app/api/profile/route');
  balanceRoute = await import('../../apps/cabinet/src/app/api/admin/users/[id]/balance/route');
  ({ createAdmin } = await import('../../apps/cabinet/src/lib/create-admin'));
  ({ pool } = await import('../../apps/cabinet/src/lib/auth'));
}, 120_000);

afterAll(async () => {
  await pool?.end();
  await container?.stop();
});

function migrate(url: string) {
  return execFileSync(process.execPath, ['apps/cabinet/scripts/migrate.mjs'], {
    env: { ...process.env, DATABASE_URL: url },
    encoding: 'utf8',
  });
}

function cookieFrom(response: Response) {
  const cookies = typeof response.headers.getSetCookie === 'function' ? response.headers.getSetCookie() : [];
  if (cookies.length > 0) return cookies.map((item) => item.split(';')[0]).join('; ');
  return response.headers.get('set-cookie')?.split(';')[0] ?? '';
}

function jsonRequest(method: string, path: string, cookie = '', body?: unknown) {
  return new Request(`${origin}${path}`, {
    method,
    headers: {
      ...(cookie ? { cookie } : {}),
      origin,
      ...(body !== undefined ? { 'content-type': 'application/json' } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
}

async function signUp(email: string) {
  const response = await authRoute.POST(new Request(`${origin}/api/auth/sign-up/email`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin },
    body: JSON.stringify({ email, password: 'password-123', firstName: 'Ирина', lastName: 'Лебедева' }),
  }));
  expect(response.status).toBe(200);
  const user = await pool.query('SELECT id FROM "user" WHERE email = $1', [email]);
  return { cookie: cookieFrom(response), id: user.rows[0].id as string };
}

test('migration keeps old records and installs three demo banners once', async () => {
  const legacy = await pool.query('SELECT user_id, first_name, last_name FROM "user" WHERE id = $1', ['legacy-user']);
  expect(legacy.rows).toEqual([{ user_id: null, first_name: null, last_name: null }]);
  const campaign = await pool.query('SELECT campaign_id, public_id, name FROM campaign WHERE campaign_id = $1', [legacyCampaignId]);
  expect(campaign.rows[0].campaign_id).toBe(legacyCampaignId);
  expect(campaign.rows[0].public_id).toBeNull();
  expect(campaign.rows[0].name).toBeNull();
  const banners = await pool.query('SELECT banner_key FROM demo_banner ORDER BY banner_key');
  expect(banners.rows.map((row) => row.banner_key)).toEqual(['demo-coffee', 'demo-delivery', 'demo-headphones']);
  migrate(container.getConnectionUri());
  const again = await pool.query('SELECT count(*)::int AS count FROM demo_banner');
  expect(again.rows[0].count).toBe(3);
});

test('advertiser profile starts at zero and an administrator top-up is exact and atomic', async () => {
  const advertiser = await signUp('balance@example.com');
  const before = await pool.query('SELECT "updatedAt" FROM "user" WHERE id = $1', [advertiser.id]);
  const profile = await profileRoute.GET(jsonRequest('GET', '/api/profile', advertiser.cookie));
  expect(await profile.json()).toMatchObject({
    profile: { user_id: expect.any(Number), first_name: 'Ирина', last_name: 'Лебедева', balance_usd: '0.00', role: 'advertiser' },
  });
  await createAdmin('balance-admin@example.com', 'password-123', 'Ольга', 'Орлова');
  const adminLogin = await authRoute.POST(new Request(`${origin}/api/auth/sign-in/email`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin },
    body: JSON.stringify({ email: 'balance-admin@example.com', password: 'password-123' }),
  }));
  const adminCookie = cookieFrom(adminLogin);
  const refused = await balanceRoute.POST(jsonRequest('POST', `/api/admin/users/${advertiser.id}/balance`, advertiser.cookie, { amount: '1,25' }), { params: Promise.resolve({ id: advertiser.id }) });
  expect(refused.status).toBe(403);
  const invalid = await balanceRoute.POST(jsonRequest('POST', `/api/admin/users/${advertiser.id}/balance`, adminCookie, { amount: '1.234' }), { params: Promise.resolve({ id: advertiser.id }) });
  expect(invalid.status).toBe(400);
  const credited = await balanceRoute.POST(jsonRequest('POST', `/api/admin/users/${advertiser.id}/balance`, adminCookie, { amount: '1,25' }), { params: Promise.resolve({ id: advertiser.id }) });
  expect(credited.status).toBe(200);
  expect(await credited.json()).toEqual({ balance_usd: '1.25' });
  const [first, second] = await Promise.all([
    balanceRoute.POST(jsonRequest('POST', `/api/admin/users/${advertiser.id}/balance`, adminCookie, { amount: '1.00' }), { params: Promise.resolve({ id: advertiser.id }) }),
    balanceRoute.POST(jsonRequest('POST', `/api/admin/users/${advertiser.id}/balance`, adminCookie, { amount: '2.50' }), { params: Promise.resolve({ id: advertiser.id }) }),
  ]);
  expect([first.status, second.status]).toEqual([200, 200]);
  const owner = await profileRoute.GET(jsonRequest('GET', '/api/profile', advertiser.cookie));
  expect((await owner.json()).profile.balance_usd).toBe('4.75');
  const legacyView = await campaignRoute.GET(jsonRequest('GET', `/api/campaigns/${legacyCampaignId}`, adminCookie), { params: Promise.resolve({ id: legacyCampaignId }) });
  expect(await legacyView.json()).toMatchObject({ campaign_id: legacyCampaignId, public_id: null, name: null });
  const history = await pool.query('SELECT recipient_id, admin_id, amount_cents FROM balance_credit WHERE recipient_id = $1 ORDER BY amount_cents', [advertiser.id]);
  expect(history.rows.map((row) => Number(row.amount_cents))).toEqual([100, 125, 250]);
  expect(history.rows.every((row) => row.admin_id)).toBe(true);
  const after = await pool.query('SELECT "updatedAt" FROM "user" WHERE id = $1', [advertiser.id]);
  expect(after.rows[0].updatedAt).toEqual(before.rows[0].updatedAt);
  const stillZero = await pool.query('SELECT balance_cents FROM advertiser_balance WHERE user_id = $1', ['legacy-user']);
  expect(stillZero.rowCount).toBe(0);
});

test('demo banner is drawn from the catalog and is not stored until the creative is saved', async () => {
  const owner = await signUp('sample@example.com');
  const created = await campaignsRoute.POST(jsonRequest('POST', '/api/campaigns', owner.cookie, {
    name: 'Демо', traffic_category: 'adult', payment_model: 'CPM',
  }));
  expect(created.status).toBe(201);
  const campaign = await created.json();
  const seen = new Set<string>();
  for (let attempt = 0; attempt < 80 && seen.size < 3; attempt += 1) {
    const sample = await sampleRoute.POST(
      jsonRequest('POST', `/api/campaigns/${campaign.campaign_id}/creative/sample`, owner.cookie),
      { params: Promise.resolve({ id: campaign.campaign_id }) },
    );
    expect(sample.status).toBe(200);
    const body = await sample.json();
    seen.add(body.banner_key);
    expect(body.sample_click_url).toBe('https://example.com');
    expect(Buffer.from(body.image_base64, 'base64').readUInt32BE(16)).toBe(300);
  }
  expect([...seen].sort()).toEqual(['demo-coffee', 'demo-delivery', 'demo-headphones']);
  const stored = await pool.query('SELECT count(*)::int AS count FROM creative WHERE campaign_id = $1', [campaign.campaign_id]);
  expect(stored.rows[0].count).toBe(0);
  const other = await signUp('sample-other@example.com');
  const forbidden = await sampleRoute.POST(
    jsonRequest('POST', `/api/campaigns/${campaign.campaign_id}/creative/sample`, other.cookie),
    { params: Promise.resolve({ id: campaign.campaign_id }) },
  );
  expect(forbidden.status).toBe(404);
});
