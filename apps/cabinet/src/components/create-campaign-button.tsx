'use client';

import { useRouter } from 'next/navigation';
import { useRef, useState, type FormEvent } from 'react';
import { PAYMENT_MODELS, TRAFFIC_CATEGORIES, campaignAddress, type CampaignJson } from '../lib/campaigns/rules';

export function CreateCampaignButton({ ownerId }: { ownerId?: string }) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError('');
    const form = new FormData(event.currentTarget);
    try {
      const response = await fetch('/api/campaigns', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({
          ...(ownerId ? { owner_id: ownerId } : {}),
          name: form.get('name'),
          traffic_category: form.get('traffic_category'),
          payment_model: form.get('payment_model'),
        }),
      });
      const payload = await response.json().catch(() => ({})) as Partial<CampaignJson> & { message?: string };
      if (!response.ok || !payload.campaign_id) {
        setError(payload.message ?? 'Действие не выполнено.');
        return;
      }
      dialog.current?.close();
      router.push(`/cabinet/campaigns/${campaignAddress({ campaign_id: payload.campaign_id, public_id: payload.public_id ?? null })}`);
      router.refresh();
    } catch {
      setError('Действие не выполнено.');
    } finally {
      setPending(false);
    }
  }

  return <>
    <button type="button" className="button primary" onClick={() => dialog.current?.showModal()}>Создать кампанию</button>
    <dialog ref={dialog} aria-labelledby="create-campaign-title" onClose={() => setError('')}>
      <form className="form" onSubmit={create}>
        <h2 id="create-campaign-title">Новая кампания</h2>
        {error && <p role="alert" className="form-error">{error}</p>}
        <label className="field">Название<input name="name" required /></label>
        <label className="field">Категория трафика
          <select name="traffic_category" required defaultValue="mainstream">
            {TRAFFIC_CATEGORIES.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
        </label>
        <label className="field">Модель оплаты
          <select name="payment_model" required defaultValue="CPC">
            {PAYMENT_MODELS.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
        </label>
        <div className="row">
          <button className="button primary" type="submit" disabled={pending}>{pending ? 'Создаём…' : 'Создать'}</button>
          <button className="button" type="button" onClick={() => dialog.current?.close()}>Отмена</button>
        </div>
      </form>
    </dialog>
  </>;
}
