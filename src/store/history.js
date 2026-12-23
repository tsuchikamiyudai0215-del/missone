// 取引履歴(送金・受取・URL送金・請求)をサーバーから取得する
import { apiFetch } from './session.js';

export async function getTransactionHistory(signal) {
  const response = await apiFetch('/api/history', { cache: 'no-store', signal });
  if (!response.ok) throw new Error('取引履歴を取得できませんでした。');
  const payload = await response.json();
  return Array.isArray(payload?.items) ? payload.items : [];
}
