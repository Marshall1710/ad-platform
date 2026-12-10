import Link from 'next/link';

export function UserTable({ users }: { users: Array<{ id: string; user_id: number | null; first_name: string | null; last_name: string | null; email: string; role: string }> }) {
  return <section className="panel" aria-label="Список пользователей">
    <div className="table-wrap"><table>
      <thead><tr><th scope="col">ID</th><th scope="col">Имя и фамилия</th><th scope="col">Email</th><th scope="col">Роль</th></tr></thead>
      <tbody>
        {users.map((user) => {
          const name = [user.first_name, user.last_name].filter(Boolean).join(' ');
          return <tr key={user.id}>
            <td>{user.user_id ?? '—'}</td>
            <td>{user.role === 'advertiser'
              ? <Link href={`/cabinet/advertisers/${user.id}`} aria-label={`${name || 'Рекламодатель'} ${user.email}`}>{name || user.email}</Link>
              : (name || '—')}</td>
            <td>{user.email}</td>
            <td>{user.role === 'admin' ? 'Администратор' : 'Рекламодатель'}</td>
          </tr>;
        })}
      </tbody>
    </table></div>
  </section>;
}
