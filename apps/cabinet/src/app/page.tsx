import Link from 'next/link';
import { Brand } from '../components/cabinet-frame';

export default function Home() {
  return <main className="auth">
    <section className="panel pad form">
      <Brand />
      <h1>Кабинет рекламодателя</h1>
      <p className="muted">Управление рекламой начинается с учётной записи.</p>
      <nav aria-label="Доступ в кабинет" className="home-links">
        <Link href="/register">Зарегистрироваться</Link>
        <Link href="/login">Войти</Link>
      </nav>
    </section>
  </main>;
}
