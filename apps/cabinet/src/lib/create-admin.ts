import { createAuth, pool } from './auth';

export async function createAdmin(email: string, password: string, firstName: string, lastName: string): Promise<void> {
  const normalized = email.trim().toLowerCase();
  const given = firstName.trim();
  const family = lastName.trim();
  if (!given || !family) throw new Error('Укажите имя и фамилию.');
  const result = await createAuth('admin').api.signUpEmail({
    body: { email: normalized, password, name: `${given} ${family}`, firstName: given, lastName: family },
  });
  const saved = await pool.query('SELECT 1 FROM "user" WHERE id = $1 AND email = $2 AND role = $3', [
    result.user.id, normalized, 'admin',
  ]);
  if (!saved.rowCount) throw new Error('Administrator was not created');
}
