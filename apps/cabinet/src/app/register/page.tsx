import Link from 'next/link';
import { Brand } from '../../components/cabinet-frame';
import { AuthForm } from '../../components/auth-form';

export default function RegisterPage() {
  return <main className="auth">
    <section className="panel pad form">
      <Brand />
      <h1>Регистрация рекламодателя</h1>
      <p className="muted">Создайте учётную запись для доступа к кабинету.</p>
      <AuthForm mode="register" />
      <p>Уже зарегистрированы? <Link href="/login">Войти</Link></p>
    </section>
  </main>;
}
