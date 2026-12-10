import Link from 'next/link';
import { LogoutButton } from './logout-button';
import { CabinetNav } from './cabinet-nav';

export function CabinetFrame({
  role,
  title,
  children,
}: {
  role: 'advertiser' | 'admin';
  title: string;
  children: React.ReactNode;
}) {
  return <div className="shell">
    <aside className="rail">
      <div className="brand"><span className="brand-mark" aria-hidden="true">A</span> Кабинет</div>
      <CabinetNav role={role} />
      <div className="rail-bottom"><LogoutButton /></div>
    </aside>
    <div className="work">
      <header className="bar"><span className="break">{title}</span></header>
      <main className="content">{children}</main>
    </div>
  </div>;
}

export function Brand() {
  return <div className="brand"><span className="brand-mark" aria-hidden="true">A</span> Кабинет</div>;
}

export function profileTitle(profile: { first_name: string | null; last_name: string | null; email: string }) {
  const name = [profile.first_name, profile.last_name].filter(Boolean).join(' ');
  return name || profile.email;
}

export function ProfileFacts({ profile, balance }: {
  profile: { user_id: number | null; first_name: string | null; last_name: string | null; email: string; role: string; created_at: string; updated_at: string };
  balance?: string | null;
}) {
  const rows: Array<[string, string]> = [
    ['Имя', profile.first_name ?? '—'],
    ['Фамилия', profile.last_name ?? '—'],
    ['Email', profile.email],
    ['ID', profile.user_id === null ? '—' : String(profile.user_id)],
    ['Роль', profile.role === 'admin' ? 'Администратор' : 'Рекламодатель'],
    ['Создан', formatStamp(profile.created_at)],
    ['Обновлён', formatStamp(profile.updated_at)],
  ];
  return <section className="panel pad">
    <h2>Данные профиля</h2>
    <dl className="info">
      {rows.map(([label, value]) => <div key={label}><dt className="small muted">{label}</dt><dd>{value}</dd></div>)}
      {balance !== undefined && balance !== null && <div><dt className="small muted">Баланс</dt><dd>${balance}</dd></div>}
    </dl>
  </section>;
}

export function BalanceBadge({ amount }: { amount: string }) {
  return <div className="balance"><div><span className="small muted">Баланс</span><strong>${amount}</strong></div></div>;
}

function formatStamp(value: string) {
  return new Intl.DateTimeFormat('ru-RU', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));
}

export function BackLink({ href, children }: { href: string; children: React.ReactNode }) {
  return <p><Link className="text-button" href={href}>
    <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="m12 19-7-7 7-7" /><path d="M19 12H5" />
    </svg>
    {children}
  </Link></p>;
}
