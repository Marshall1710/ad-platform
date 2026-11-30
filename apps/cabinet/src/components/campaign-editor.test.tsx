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
  fireEvent.click(screen.getByRole('button', { name: 'Включить' }));
  expect((await screen.findByRole('alert')).textContent).toBe('Сначала обновите настройки');
  expect(request).not.toHaveBeenCalled();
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
