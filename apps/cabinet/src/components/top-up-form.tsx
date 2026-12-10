'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';

export function TopUpForm({ userId }: { userId: string }) {
  const router = useRouter();
  const [amount, setAmount] = useState('');
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError('');
    try {
      const response = await fetch(`/api/admin/users/${userId}/balance`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ amount: amount.trim() }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(typeof payload.message === 'string' ? payload.message : 'Действие не выполнено.');
        return;
      }
      setAmount('');
      router.refresh();
    } catch {
      setError('Действие не выполнено.');
    } finally {
      setPending(false);
    }
  }

  return <form className="row" onSubmit={submit}>
    <label className="field">Сумма, USD<input inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value)} required /></label>
    <button className="button primary" type="submit" disabled={pending}>{pending ? 'Пополняем…' : 'Пополнить баланс'}</button>
    {error && <p role="alert" className="form-error">{error}</p>}
  </form>;
}
