import { getAuth } from '../../../../lib/auth';

const allowed = new Set([
  'POST sign-up/email',
  'POST sign-in/email',
  'POST sign-out',
  'GET get-session',
]);

async function handle(request: Request) {
  const prefix = '/api/auth/';
  const path = new URL(request.url).pathname;
  if (!path.startsWith(prefix) || !allowed.has(`${request.method} ${path.slice(prefix.length)}`)) {
    return new Response(null, { status: 404 });
  }

  if (path.endsWith('/email')) {
    let payload: Record<string, unknown>;
    try {
      payload = await request.json();
      if (!payload || typeof payload !== 'object' || Array.isArray(payload)) throw new Error('Invalid body');
    } catch {
      return Response.json({ message: 'Некорректные данные' }, { status: 400 });
    }
    const email = typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : payload.email;
    let body: Record<string, unknown> = { email, password: payload.password };
    if (path.endsWith('sign-up/email')) {
      const given = typeof payload.firstName === 'string' ? payload.firstName.trim() : '';
      const family = typeof payload.lastName === 'string' ? payload.lastName.trim() : '';
      if (!given || !family) return Response.json({ message: 'Укажите имя и фамилию.' }, { status: 400 });
      body = { email, password: payload.password, name: `${given} ${family}`, firstName: given, lastName: family };
    }
    request = new Request(request, { body: JSON.stringify(body) });
  }
  return getAuth().handler(request);
}

export const POST = handle;
export const GET = handle;
