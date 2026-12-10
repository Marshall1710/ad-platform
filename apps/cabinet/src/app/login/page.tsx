import Link from 'next/link';
import { Brand } from '../../components/cabinet-frame';
import { AuthForm } from '../../components/auth-form';

export default function LoginPage() {
  return <main className="auth">
    <section className="panel pad form">
      <Brand />
      <h1>Вход в кабинет</h1>
      <p className="muted">Введите email и пароль своей учётной записи.</p>
      <AuthForm mode="login" />
      <p>Нет учётной записи? <Link href="/register">Зарегистрироваться</Link></p>
    </section>
  </main>;
}
