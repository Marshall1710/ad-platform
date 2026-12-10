'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  COUNTRIES,
  COUNTRY_LABELS,
  DEVICES,
  PAYMENT_MODELS,
  TRAFFIC_CATEGORIES,
  CampaignError,
  parseBidUsd,
  statusLabel,
  type CampaignJson,
  type CampaignStatus,
} from '../lib/campaigns/rules';

export function CampaignEditor({ campaign, returnTo }: { campaign: CampaignJson; returnTo: string }) {
  const router = useRouter();
  const savedSettings = {
    name: campaign.name,
    category: campaign.traffic_category,
    model: campaign.payment_model,
    bid: campaign.bid_usd,
    countries: campaign.countries,
    devices: campaign.devices,
  };
  const settingsRevision = JSON.stringify(savedSettings);
  const creativeRevision = JSON.stringify(campaign.creative);
  const fileInput = useRef<HTMLInputElement>(null);
  const [name, setName] = useState(campaign.name ?? '');
  const [category, setCategory] = useState(campaign.traffic_category ?? '');
  const [model, setModel] = useState(campaign.payment_model ?? '');
  const [bid, setBid] = useState(campaign.bid_usd ?? '');
  const [countries, setCountries] = useState(campaign.countries);
  const [devices, setDevices] = useState(campaign.devices);
  const [creativeName, setCreativeName] = useState(campaign.creative?.name ?? '');
  const [clickUrl, setClickUrl] = useState(campaign.creative?.click_url ?? '');
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [pending, setPending] = useState(false);
  const active = campaign.status === 'active';
  const savedCreative = campaign.creative;

  useEffect(() => {
    const next = JSON.parse(settingsRevision) as typeof savedSettings;
    setName(next.name ?? '');
    setCategory(next.category ?? '');
    setModel(next.model ?? '');
    setBid(next.bid ?? '');
    setCountries(next.countries);
    setDevices(next.devices);
  }, [campaign.campaign_id, settingsRevision]);

  useEffect(() => {
    const next = JSON.parse(creativeRevision) as CampaignJson['creative'];
    setCreativeName(next?.name ?? '');
    setClickUrl(next?.click_url ?? '');
    setFile(null);
    setPreviewUrl('');
    if (fileInput.current) fileInput.current.value = '';
  }, [campaign.campaign_id, creativeRevision]);

  function toggle(list: string[], value: string, update: (next: string[]) => void) {
    update(list.includes(value) ? list.filter((item) => item !== value) : [...list, value]);
  }

  function settingsAreDirty() {
    return name.trim() !== (campaign.name ?? '')
      || category !== (campaign.traffic_category ?? '')
      || model !== (campaign.payment_model ?? '')
      || bid.trim() !== (campaign.bid_usd ?? '')
      || !sameSet(countries, campaign.countries)
      || !sameSet(devices, campaign.devices);
  }

  function creativeIsDirty() {
    return file !== null
      || creativeName !== (savedCreative?.name ?? '')
      || clickUrl !== (savedCreative?.click_url ?? '');
  }

  async function saveSettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setNotice('');
    let bidValue: string | null;
    try {
      bidValue = bidForSubmit(campaign.status, bid);
    } catch (caught) {
      setError(caught instanceof CampaignError ? caught.message : 'Ставка указана неверно.');
      return;
    }
    await submit(`/api/campaigns/${campaign.campaign_id}`, 'PATCH', {
      name: name.trim(),
      traffic_category: category,
      payment_model: model,
      bid_usd: bidValue,
      countries,
      devices,
    }, 'Настройки сохранены.');
  }

  async function saveCreative(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setNotice('');
    const form = new FormData();
    form.set('name', creativeName);
    form.set('click_url', clickUrl);
    if (file) form.set('image', file);
    const creating = !savedCreative;
    if (creating && !file) {
      setError('Нужно изображение JPEG или PNG 300×250.');
      return;
    }
    const saved = await send(`/api/campaigns/${campaign.campaign_id}/creative`, creating ? 'POST' : 'PATCH', form, 'Креатив сохранён.');
    if (saved) {
      setFile(null);
      setPreviewUrl('');
      if (fileInput.current) fileInput.current.value = '';
    }
  }

  async function useDemo() {
    setPending(true);
    setError('');
    setNotice('');
    try {
      const response = await fetch(`/api/campaigns/${campaign.campaign_id}/creative/sample`, { method: 'POST', credentials: 'same-origin' });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(typeof payload.message === 'string' ? payload.message : 'Демо-баннер временно недоступен.');
        return;
      }
      const bytes = Uint8Array.from(atob(payload.image_base64), (char) => char.charCodeAt(0));
      setFile(new File([bytes], `${payload.banner_key}.png`, { type: payload.content_type }));
      setPreviewUrl(`data:${payload.content_type};base64,${payload.image_base64}`);
      if (clickUrl.trim() === '') setClickUrl(payload.sample_click_url);
    } catch {
      setError('Демо-баннер временно недоступен.');
    } finally {
      setPending(false);
    }
  }

  async function activate() {
    if (settingsAreDirty()) {
      setError('Сначала обновите настройки');
      setNotice('');
      return;
    }
    if (creativeIsDirty()) {
      setError('Сначала сохраните креатив');
      setNotice('');
      return;
    }
    await submit(`/api/campaigns/${campaign.campaign_id}/activate`, 'POST', undefined, 'Кампания включена.');
  }

  async function pause() {
    await submit(`/api/campaigns/${campaign.campaign_id}/pause`, 'POST', undefined, 'Кампания поставлена на паузу.');
  }

  async function remove(returnTo: string) {
    await send(`/api/campaigns/${campaign.campaign_id}`, 'DELETE', undefined, '', returnTo);
  }

  async function removeCreative() {
    await send(`/api/campaigns/${campaign.campaign_id}/creative`, 'DELETE', undefined, 'Креатив удалён.');
  }

  async function submit(url: string, method: string, body: object | undefined, success: string) {
    await send(url, method, body === undefined ? undefined : JSON.stringify(body), success, undefined, body !== undefined);
  }

  async function send(url: string, method: string, body: BodyInit | undefined, success: string, nextUrl?: string, jsonBody = false) {
    setPending(true);
    setError('');
    setNotice('');
    try {
      const response = await fetch(url, {
        method,
        credentials: 'same-origin',
        headers: jsonBody ? { 'content-type': 'application/json' } : undefined,
        body,
      });
      if (response.status === 204) {
        if (nextUrl) {
          router.push(nextUrl);
          router.refresh();
        } else {
          setNotice(success);
          router.refresh();
        }
        return true;
      }
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(typeof payload.message === 'string' ? payload.message : 'Действие не выполнено.');
        return false;
      }
      setNotice(success);
      router.refresh();
      return true;
    } catch {
      setError('Действие не выполнено.');
      return false;
    } finally {
      setPending(false);
    }
  }

  const shownPreview = previewUrl || (savedCreative ? `/api/campaigns/${campaign.campaign_id}/creative/image` : '');
  const bidHint = model === 'CPM' ? 'от $0.001 за 1000 показов' : 'от $0.001 за клик';
  const publicLabel = campaign.public_id === null ? campaign.campaign_id : `#${campaign.public_id}`;
  const statusAction = active ? 'Поставить кампанию на паузу' : 'Включить кампанию';
  const settingsDirty = settingsAreDirty();
  const creativeDirty = creativeIsDirty();

  return <>
    <div className="detail-head">
      <div className="heading">
        <p className="eyebrow">Кампания {publicLabel} · Banner {campaign.width}×{campaign.height}</p>
        <h1>{campaign.name ?? 'Без названия'}</h1>
      </div>
      <div className="row">
        <span className={active ? 'state active' : 'state'}>{statusLabel(campaign.status)}</span>
        <button type="button" className="icon-button" aria-label={statusAction} title={statusAction} disabled={pending} onClick={active ? pause : activate}>
          <span aria-hidden="true">{active ? '⏸' : '▶'}</span>
        </button>
        {!active && <button type="button" className="button danger" disabled={pending} onClick={() => remove(returnTo)}>
          <TrashIcon /> Удалить
        </button>}
      </div>
    </div>
    {notice && <p role="status" className="notice">{notice}</p>}
    {error && <p role="alert" className="form-error">{error}</p>}
    <div className="split">
    <form className="panel pad form" onSubmit={saveSettings}>
      <div className="stack">
        <h2>Настройки кампании</h2>
        {active && <p className="small muted">Название, модель и категорию можно менять на паузе.</p>}
      </div>
      <label className="field" htmlFor="campaign-name">Название
        <input id="campaign-name" value={name} disabled={active || pending} onChange={(event) => setName(event.target.value)} />
      </label>
      <div className="fields">
        <label className="field" htmlFor="traffic-category">Категория трафика
          <select id="traffic-category" value={category} disabled={active || pending} onChange={(event) => setCategory(event.target.value)}>
            <option value="">Не задано</option>
            {TRAFFIC_CATEGORIES.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
        </label>
        <label className="field" htmlFor="payment-model">Модель оплаты
          <select id="payment-model" value={model} disabled={active || pending} onChange={(event) => setModel(event.target.value)}>
            <option value="">Не задано</option>
            {PAYMENT_MODELS.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
        </label>
      </div>
      <label className="field" htmlFor="bid">Ставка, USD
        <input id="bid" inputMode="decimal" value={bid} disabled={pending} onChange={(event) => setBid(event.target.value)} />
      </label>
      <span className="small muted">{bidHint}</span>
      <fieldset>
        <legend>Таргетинг</legend>
        <div className="stack">
          <details>
            <summary><span>Страны</span> <span className="small muted">{countries.length ? `· ${countries.join(', ')}` : '· Все'}</span></summary>
            <div className="checks">
              {COUNTRIES.map((code) => <label key={code}>
                <input type="checkbox" name="country" value={code} checked={countries.includes(code)} disabled={pending}
                  onChange={() => toggle(countries, code, setCountries)} /> {COUNTRY_LABELS[code]} ({code})
              </label>)}
            </div>
          </details>
          <details>
            <summary><span>Устройства</span> <span className="small muted">{devices.length ? `· ${devices.join(', ')}` : '· Все'}</span></summary>
            <div className="checks">
              {DEVICES.map((device) => <label key={device}>
                <input type="checkbox" name="device" value={device} checked={devices.includes(device)} disabled={pending}
                  onChange={() => toggle(devices, device, setDevices)} /> {device}
              </label>)}
            </div>
          </details>
        </div>
      </fieldset>
      <div className="row">
        <button className="button primary" type="submit" disabled={pending}>Обновить</button>
        {settingsDirty && <span className="small muted">Есть несохранённые изменения</span>}
      </div>
    </form>
    <form className="panel pad form" onSubmit={saveCreative}>
      <div className="stack">
        <h2>Креатив</h2>
        <p className="small muted">{active ? 'Креатив можно изменить на паузе.' : 'JPEG или PNG · 300×250 · до 1 МиБ'}</p>
      </div>
      <div className="creative-preview">
        {shownPreview
          ? <img alt={previewUrl ? 'Предпросмотр баннера 300×250' : 'Текущий креатив'} src={shownPreview} />
          : <span>Баннер появится здесь</span>}
      </div>
      {!active && <>
        <label className="field" htmlFor="creative-image">Изображение
          <input ref={fileInput} id="creative-image" type="file" accept="image/jpeg,image/png" disabled={pending}
            onChange={(event) => {
              const next = event.target.files?.[0] ?? null;
              setFile(next);
              setPreviewUrl(next ? URL.createObjectURL(next) : '');
            }} />
        </label>
        <button className="button" type="button" disabled={pending} onClick={useDemo}>Использовать демо-баннер</button>
      </>}
      <label className="field" htmlFor="creative-name">Название креатива
        <input id="creative-name" value={creativeName} disabled={active || pending} onChange={(event) => setCreativeName(event.target.value)} />
      </label>
      <label className="field" htmlFor="click-url">Ссылка перехода
        <input id="click-url" type="url" value={clickUrl} disabled={active || pending} onChange={(event) => setClickUrl(event.target.value)} />
      </label>
      <div className="row">
        <button className="button primary" type="submit" disabled={active || pending}>Сохранить креатив</button>
        {savedCreative && <button type="button" className="text-button" disabled={active || pending} onClick={removeCreative}>Удалить креатив</button>}
        {creativeDirty && <span className="small muted">Есть несохранённые изменения</span>}
      </div>
    </form>
    </div>
  </>;
}

function TrashIcon() {
  return <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M10 11v6" /><path d="M14 11v6" /><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" /><path d="M3 6h18" /><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
  </svg>;
}

function bidForSubmit(status: CampaignStatus, value: string) {
  if (value.trim() === '') {
    if (status === 'active') throw new CampaignError(400, 'У активной кампании нужна допустимая ставка.', 'bid_usd');
    return null;
  }
  parseBidUsd(value.trim());
  return value.trim();
}

function sameSet(left: string[], right: string[]) {
  return left.length === right.length && left.every((item) => right.includes(item));
}
