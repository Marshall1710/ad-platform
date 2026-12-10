import type { PoolClient } from 'pg';
import { pool } from './auth';
import type { Actor } from './campaigns/access';
import { withTransaction } from './campaigns/repository';
import { CampaignError } from './campaigns/rules';

const AMOUNT_PATTERN = /^(?:0|[1-9]\d*)(?:[.,]\d{1,2})?$/;

export type AccountProfile = {
  id: string;
  user_id: number | null;
  first_name: string | null;
  last_name: string | null;
  email: string;
  role: 'advertiser' | 'admin';
  created_at: string;
  updated_at: string;
  balance_usd: string | null;
};

export function parseUsdCents(value: unknown) {
  if (typeof value !== 'string' || value !== value.trim() || !AMOUNT_PATTERN.test(value)) throw amountError();
  const [whole, fraction = ''] = value.replace(',', '.').split('.');
  const cents = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  if (!Number.isSafeInteger(cents) || cents <= 0) throw amountError();
  return cents;
}

export function formatUsdCents(cents: number) {
  return `${Math.trunc(cents / 100)}.${String(Math.abs(cents) % 100).padStart(2, '0')}`;
}

export async function readProfile(userId: string) {
  const result = await pool.query(
    `select u.id, u.user_id, u.first_name, u.last_name, u.email, u.role, u."createdAt", u."updatedAt", b.balance_cents
     from "user" u
     left join advertiser_balance b on b.user_id = u.id
     where u.id = $1`,
    [userId],
  );
  return result.rows[0] ? mapProfile(result.rows[0]) : null;
}

export async function topUpAdvertiser(actor: Actor, recipientId: string, amount: unknown) {
  if (actor.role !== 'admin') throw new CampaignError(403, 'Недостаточно прав.');
  return creditAdvertiser(actor.id, recipientId, amount);
}

async function creditAdvertiser(adminId: string, recipientId: string, amount: unknown) {
  const cents = parseUsdCents(amount);
  const balance = await withTransaction((client) => creditLocked(client, adminId, recipientId, cents));
  return { balance_usd: formatUsdCents(balance) };
}

async function creditLocked(client: PoolClient, adminId: string, recipientId: string, cents: number) {
  const user = await client.query(`select id, role, "updatedAt" from "user" where id = $1 for update`, [recipientId]);
  const row = user.rows[0] as { id: string; role: string; updatedAt: Date } | undefined;
  if (!row || row.role !== 'advertiser') throw new CampaignError(404, 'Рекламодатель не найден.');
  const updatedAt = new Date(row.updatedAt).toISOString();
  await client.query(
    `insert into advertiser_balance (user_id, balance_cents) values ($1, 0) on conflict (user_id) do nothing`,
    [recipientId],
  );
  const locked = await client.query(`select balance_cents from advertiser_balance where user_id = $1 for update`, [recipientId]);
  const next = Number(locked.rows[0].balance_cents) + cents;
  await client.query(`update advertiser_balance set balance_cents = $2 where user_id = $1`, [recipientId, next]);
  await client.query(
    `insert into balance_credit (recipient_id, admin_id, amount_cents) values ($1, $2, $3)`,
    [recipientId, adminId, cents],
  );
  const after = await client.query(`select "updatedAt" from "user" where id = $1`, [recipientId]);
  if (new Date(after.rows[0].updatedAt).toISOString() !== updatedAt) {
    throw new CampaignError(500, 'Действие не выполнено.');
  }
  return next;
}

function mapProfile(row: Record<string, unknown>): AccountProfile {
  const role = row.role === 'admin' ? 'admin' : 'advertiser';
  return {
    id: String(row.id),
    user_id: row.user_id === null || row.user_id === undefined ? null : Number(row.user_id),
    first_name: (row.first_name as string | null) ?? null,
    last_name: (row.last_name as string | null) ?? null,
    email: String(row.email),
    role,
    created_at: new Date(row.createdAt as string | Date).toISOString(),
    updated_at: new Date(row.updatedAt as string | Date).toISOString(),
    balance_usd: role === 'advertiser'
      ? formatUsdCents(row.balance_cents === null || row.balance_cents === undefined ? 0 : Number(row.balance_cents))
      : null,
  };
}

function amountError() {
  return new CampaignError(400, 'Сумма пополнения должна быть больше нуля, с точностью до цента.', 'amount');
}
