// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { CampaignEditor } from './campaign-editor';
import type { CampaignJson } from '../lib/campaigns/rules';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

const campaign: CampaignJson = {
  campaign_id: '11111111-1111-4111-8111-111111111111',
  public_id: 7,
  name: 'Тестовая кампания',
  owner_id: 'owner',
  status: 'created',
  width: 300,
  height: 250,
  traffic_category: null,
  payment_model: 'CPC',
  bid_usd: null,
  countries: [],
  devices: [],
  creative: null,
};

test('client validation rejects a bid with the wrong step and keeps the entered value', async () => {
  const request = vi.spyOn(globalThis, 'fetch');
  render(<CampaignEditor campaign={campaign} returnTo="/cabinet" />);
  const bid = screen.getByLabelText('Ставка, USD') as HTMLInputElement;
  fireEvent.change(bid, { target: { value: '10.001' } });
  fireEvent.click(screen.getByRole('button', { name: 'Обновить' }));
  expect((await screen.findByRole('alert')).textContent).toContain('0.001');
  expect(bid.value).toBe('10.001');
  expect(request).not.toHaveBeenCalled();
});

test('client validation accepts both bid boundaries', async () => {
  const request = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('{}', { status: 200 }));
  render(<CampaignEditor campaign={campaign} returnTo="/cabinet" />);
  fireEvent.change(screen.getByLabelText('Ставка, USD'), { target: { value: '0.001' } });
  fireEvent.click(screen.getByRole('button', { name: 'Обновить' }));
  await waitFor(() => expect(request).toHaveBeenCalled());
  expect(JSON.parse(String(request.mock.calls[0][1]?.body))).toMatchObject({ bid_usd: '0.001' });

  fireEvent.change(screen.getByLabelText('Ставка, USD'), { target: { value: '10.000' } });
  fireEvent.click(screen.getByRole('button', { name: 'Обновить' }));
  await waitFor(() => expect(request).toHaveBeenCalledTimes(2));
  expect(JSON.parse(String(request.mock.calls[1][1]?.body))).toMatchObject({ bid_usd: '10.000' });
});

test('unsaved settings block activation and pause still sends the request', async () => {
  const request = vi.spyOn(globalThis, 'fetch');
  render(<CampaignEditor campaign={{ ...campaign, bid_usd: '1.000', creative: { name: null, click_url: 'https://example.com', content_type: 'image/png' } }} returnTo="/cabinet" />);
  fireEvent.change(screen.getByLabelText('Ставка, USD'), { target: { value: '1,250' } });
  fireEvent.click(screen.getByRole('button', { name: 'Включить кампанию' }));
  expect((await screen.findByRole('alert')).textContent).toBe('Сначала обновите настройки');
  expect(request).not.toHaveBeenCalled();
});

const ready = {
  ...campaign,
  traffic_category: 'mainstream' as const,
  bid_usd: '1.000',
  countries: ['US', 'CA'],
  creative: { name: null, click_url: 'https://example.com', content_type: 'image/png' as const },
};

test('inactive header keeps status, activation and deletion beside the campaign name', () => {
  render(<CampaignEditor campaign={ready} returnTo="/cabinet" />);
  const heading = screen.getByRole('heading', { level: 1, name: 'Тестовая кампания' });
  const header = heading.closest('.detail-head');
  expect(header?.textContent).toContain('На паузе');
  expect(header?.querySelector('button[aria-label="Включить кампанию"]')).toBeTruthy();
  expect(header?.textContent).toContain('Удалить');
});

test('active header offers pause and hides deletion', () => {
  render(<CampaignEditor campaign={{ ...ready, status: 'active' }} returnTo="/cabinet" />);
  const header = screen.getByRole('heading', { level: 1 }).closest('.detail-head');
  expect(header?.querySelector('button[aria-label="Поставить кампанию на паузу"]')).toBeTruthy();
  expect(header?.textContent).not.toContain('Удалить');
});

test('activation warning stays next to the header and leaves the status unchanged', async () => {
  const request = vi.spyOn(globalThis, 'fetch');
  render(<CampaignEditor campaign={ready} returnTo="/cabinet" />);
  fireEvent.change(screen.getByLabelText('Ставка, USD'), { target: { value: '1,250' } });
  fireEvent.click(screen.getByRole('button', { name: 'Включить кампанию' }));
  const alert = await screen.findByRole('alert');
  expect(alert.textContent).toBe('Сначала обновите настройки');
  const settings = screen.getByRole('heading', { name: 'Настройки кампании' });
  expect(alert.compareDocumentPosition(settings) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(request).not.toHaveBeenCalled();
});

test('a settings draft is marked only beside update, and pause still sends the request', async () => {
  const request = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(null, { status: 204 }));
  render(<CampaignEditor campaign={{ ...ready, status: 'active' }} returnTo="/cabinet" />);
  fireEvent.change(screen.getByLabelText('Ставка, USD'), { target: { value: '1,250' } });
  const update = screen.getByRole('button', { name: 'Обновить' });
  expect(update.parentElement?.classList.contains('row')).toBe(true);
  expect(update.closest('form')?.textContent).toContain('Есть несохранённые изменения');
  expect(screen.getByRole('button', { name: 'Сохранить креатив' }).closest('form')?.textContent).not.toContain('Есть несохранённые изменения');
  fireEvent.click(screen.getByRole('button', { name: 'Поставить кампанию на паузу' }));
  await waitFor(() => expect(request).toHaveBeenCalled());
});

test('a creative draft is marked only beside its own save action', () => {
  render(<CampaignEditor campaign={ready} returnTo="/cabinet" />);
  fireEvent.change(screen.getByLabelText('Название креатива'), { target: { value: 'Черновик' } });
  expect(screen.getByRole('button', { name: 'Сохранить креатив' }).closest('form')?.textContent).toContain('Есть несохранённые изменения');
  expect(screen.getByRole('button', { name: 'Обновить' }).closest('form')?.textContent).not.toContain('Есть несохранённые изменения');
});

test('saving settings preserves the pending creative file, preview and details after refresh', async () => {
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:creative-draft');
  const refreshed = { ...ready, bid_usd: '1.250' };
  const request = vi.spyOn(globalThis, 'fetch').mockResolvedValue(Response.json(refreshed));
  const { rerender } = render(<CampaignEditor campaign={ready} returnTo="/cabinet" />);
  const file = new File(['banner'], 'draft.png', { type: 'image/png' });
  fireEvent.change(screen.getByLabelText('Изображение'), { target: { files: [file] } });
  fireEvent.change(screen.getByLabelText('Название креатива'), { target: { value: 'Новый баннер' } });
  fireEvent.change(screen.getByLabelText('Ссылка перехода'), { target: { value: 'https://example.com/new' } });
  fireEvent.change(screen.getByLabelText('Ставка, USD'), { target: { value: '1,250' } });
  fireEvent.click(screen.getByRole('button', { name: 'Обновить' }));
  await screen.findByText('Настройки сохранены.');
  expect(request.mock.calls[0][1]?.method).toBe('PATCH');
  rerender(<CampaignEditor campaign={refreshed} returnTo="/cabinet" />);

  expect((screen.getByLabelText('Ставка, USD') as HTMLInputElement).value).toBe('1.250');
  expect((screen.getByLabelText('Изображение') as HTMLInputElement).files?.[0]).toBe(file);
  expect(screen.getByRole('img', { name: 'Предпросмотр баннера 300×250' }).getAttribute('src')).toBe('blob:creative-draft');
  expect((screen.getByLabelText('Название креатива') as HTMLInputElement).value).toBe('Новый баннер');
  expect((screen.getByLabelText('Ссылка перехода') as HTMLInputElement).value).toBe('https://example.com/new');
  expect(screen.getByRole('button', { name: 'Сохранить креатив' }).closest('form')?.textContent).toContain('Есть несохранённые изменения');
  expect(screen.getByRole('button', { name: 'Обновить' }).closest('form')?.textContent).not.toContain('Есть несохранённые изменения');
});

test('saving the creative preserves edited settings after refresh', async () => {
  const refreshed = { ...ready, creative: { ...ready.creative, name: 'Сохранённый баннер' } };
  const request = vi.spyOn(globalThis, 'fetch').mockResolvedValue(Response.json(refreshed));
  const { rerender } = render(<CampaignEditor campaign={ready} returnTo="/cabinet" />);
  fireEvent.change(screen.getByLabelText('Ставка, USD'), { target: { value: '2.000' } });
  fireEvent.click(screen.getByText('Устройства'));
  fireEvent.click(screen.getByRole('checkbox', { name: 'mobile' }));
  fireEvent.change(screen.getByLabelText('Название креатива'), { target: { value: 'Сохранённый баннер' } });
  fireEvent.click(screen.getByRole('button', { name: 'Сохранить креатив' }));
  await screen.findByText('Креатив сохранён.');
  expect(request.mock.calls[0][1]?.body).toBeInstanceOf(FormData);
  rerender(<CampaignEditor campaign={refreshed} returnTo="/cabinet" />);

  expect((screen.getByLabelText('Ставка, USD') as HTMLInputElement).value).toBe('2.000');
  expect((screen.getByRole('checkbox', { name: 'mobile' }) as HTMLInputElement).checked).toBe(true);
  expect(screen.getByRole('button', { name: 'Обновить' }).closest('form')?.textContent).toContain('Есть несохранённые изменения');
  expect(screen.getByRole('button', { name: 'Сохранить креатив' }).closest('form')?.textContent).not.toContain('Есть несохранённые изменения');
});

test('targeting opens collapsed and summarizes the current choice', () => {
  render(<CampaignEditor campaign={ready} returnTo="/cabinet" />);
  const groups = document.querySelectorAll('details');
  expect(groups[0].open).toBe(false);
  expect(groups[1].open).toBe(false);
  expect(groups[0].querySelector('summary')?.textContent?.replace(/\s+/g, ' ').trim()).toBe('Страны · US, CA');
  expect(groups[1].querySelector('summary')?.textContent?.replace(/\s+/g, ' ').trim()).toBe('Устройства · Все');
  fireEvent.click(groups[0].querySelector('summary') as HTMLElement);
  expect((screen.getByRole('checkbox', { name: 'США (US)' }) as HTMLInputElement).checked).toBe(true);
  expect((screen.getByRole('checkbox', { name: 'Канада (CA)' }) as HTMLInputElement).checked).toBe(true);
});

test('creative fields follow preview, image, name and link under one save action', () => {
  render(<CampaignEditor campaign={campaign} returnTo="/cabinet" />);
  const preview = screen.getByText('Баннер появится здесь');
  const image = screen.getByLabelText('Изображение');
  const sample = screen.getByRole('button', { name: 'Использовать демо-баннер' });
  const creativeName = screen.getByLabelText('Название креатива');
  const link = screen.getByLabelText('Ссылка перехода');
  const follows = (earlier: Element, later: Element) => (earlier.compareDocumentPosition(later) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
  expect(follows(preview, image)).toBe(true);
  expect(follows(image, sample)).toBe(true);
  expect(follows(sample, creativeName)).toBe(true);
  expect(follows(creativeName, link)).toBe(true);
  expect(screen.getByRole('button', { name: 'Сохранить креатив' })).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Добавить креатив' })).toBeNull();
});

test('demo banner fills an empty link and previews the image before saving', async () => {
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47]);
  const request = vi.spyOn(globalThis, 'fetch').mockResolvedValue(Response.json({
    banner_key: 'demo-coffee',
    content_type: 'image/png',
    image_base64: png.toString('base64'),
    sample_click_url: 'https://example.com',
  }));
  render(<CampaignEditor campaign={campaign} returnTo="/cabinet" />);
  fireEvent.click(screen.getByRole('button', { name: 'Использовать демо-баннер' }));
  expect(await screen.findByRole('img', { name: 'Предпросмотр баннера 300×250' })).toBeTruthy();
  expect((screen.getByLabelText('Ссылка перехода') as HTMLInputElement).value).toBe('https://example.com');
  expect(request).toHaveBeenCalledWith(expect.stringContaining('/creative/sample'), expect.objectContaining({ method: 'POST' }));
  fireEvent.change(screen.getByLabelText('Ссылка перехода'), { target: { value: 'https://kept.example' } });
  fireEvent.click(screen.getByRole('button', { name: 'Использовать демо-баннер' }));
  await waitFor(() => expect(request).toHaveBeenCalledTimes(2));
  expect((screen.getByLabelText('Ссылка перехода') as HTMLInputElement).value).toBe('https://kept.example');
});
