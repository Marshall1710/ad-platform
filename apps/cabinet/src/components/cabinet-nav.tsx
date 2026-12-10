'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

export function CabinetNav({ role }: { role: 'advertiser' | 'admin' }) {
  const pathname = usePathname();
  const profile = pathname.startsWith('/cabinet/profile');
  const homeLabel = role === 'admin' ? 'Пользователи' : 'Кампании';
  return <nav className="rail-nav" aria-label="Кабинет">
    <Link href="/cabinet" aria-current={profile ? undefined : 'page'}>{homeLabel}</Link>
    <Link href="/cabinet/profile" aria-current={profile ? 'page' : undefined}>Мой профиль</Link>
  </nav>;
}
