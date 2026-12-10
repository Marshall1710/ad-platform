'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';

export function AuthForm({ mode }: { mode: 'register' | 'login' }) {
  const router = useRouter();
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const register = mode === 'register';

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    if (register && (!firstName.trim() || !lastName.trim())) {
      setError('Укажите имя и фамилию.');
      return;
    }
    setPending(true);
    try {
      const response = await fetch(register ? '/api/auth/sign-up/email' : '/api/auth/sign-in/email', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify(register
          ? { email: email.trim().toLowerCase(), password, firstName: firstName.trim(), lastName: lastName.trim() }
          : { email: email.trim().toLowerCase(), password }),
      });
      if (!response.ok) {
        if (response.status === 429) {
          setError('Слишком много попыток. Подождите немного и попробуйте снова.');
        } else if (response.status === 403) {
          setError(register
            ? 'Регистрация отклонена. Проверьте адрес кабинета и попробуйте снова.'
            : 'Вход отклонён. Проверьте адрес кабинета и попробуйте снова.');
        } else if (response.status >= 500) {
          setError('Сервис временно недоступен. Попробуйте позже.');
        } else if (register && response.status === 422) {
          setError('Email уже зарегистрирован.');
        } else if (register) {
          setError('Проверьте email и пароль.');
        } else {
          setError('Неверный email или пароль.');
        }
        return;
      }
      router.push('/cabinet');
      router.refresh();
    } catch {
      setError('Сервис временно недоступен. Попробуйте позже.');
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={submit} className="auth-form">
      {register && <div className="fields">
        <label htmlFor="first-name">Имя
          <input id="first-name" name="firstName" autoComplete="given-name" required value={firstName}
            onChange={(event) => setFirstName(event.target.value)} />
        </label>
        <label htmlFor="last-name">Фамилия
          <input id="last-name" name="lastName" autoComplete="family-name" required value={lastName}
            onChange={(event) => setLastName(event.target.value)} />
        </label>
      </div>}
      <label htmlFor="email">Email</label>
      <input id="email" name="email" type="email" autoComplete="email" required value={email}
        onChange={(event) => setEmail(event.target.value)} />
      <label htmlFor="password">Пароль</label>
      <input id="password" name="password" type="password" required minLength={8} maxLength={128}
        autoComplete={register ? 'new-password' : 'current-password'} value={password}
        onChange={(event) => setPassword(event.target.value)} />
      {error && <p role="alert" className="form-error">{error}</p>}
      <button type="submit" disabled={pending}>{pending ? 'Подождите…' : register ? 'Зарегистрироваться' : 'Войти'}</button>
    </form>
  );
}


