import { formatYen } from '../utils.js';
import { apiFetch } from './session.js';

const API = '/api/transfer-links';
const endpoint = (id) => `${API}/${encodeURIComponent(id)}`;
const PENDING_KEY = 'pendingTransferLink';

export const transferLinkStatus = {
  pending: '受け取り待ち',
  received: '受け取り済み',
  cancelled: '取り消し済み',
  expired: '期限切れ',
};

async function request(url, options) {
  const response = await apiFetch(url, options);
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) {
    const error = new Error(data?.error ?? '送金リンクの処理に失敗しました。');
    error.status = response.status;
    throw error;
  }
  return data;
}

/** 自分が作った送金リンクの一覧(新しい順)。今はどの画面にも出していない。履歴の画面に出すときに使う */
export async function listTransferLinks(signal) {
  const { transferLinks } = await request(API, { signal });
  return transferLinks;
}

export async function createTransferLink({ amount, message, accountNumber }) {
  const saved = JSON.parse(sessionStorage.getItem(PENDING_KEY) ?? 'null');
  const same = saved?.accountNumber === accountNumber && saved.amount === amount && saved.message === message;
  // 応答を受け取れなかった場合は、同じ内容の再送に同じ受付番号を使う。
  const creationId = same ? saved.creationId :
    Array.from(crypto.getRandomValues(new Uint32Array(4)), value => value.toString(36)).join('-');
  sessionStorage.setItem(PENDING_KEY, JSON.stringify({ creationId, amount, message, accountNumber }));
  try {
    const { transferLink } = await request(API, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ creationId, amount, message }),
    });
    if (!transferLink?.transferLinkId) throw new Error('発行結果を確認できません。');
    sessionStorage.removeItem(PENDING_KEY);
    return transferLink;
  } catch (error) {
    if (error.status >= 400 && error.status < 500) sessionStorage.removeItem(PENDING_KEY);
    throw error;
  }
}

export async function getTransferLink(id, { receive, signal } = {}) {
  const { transferLink } = await request(endpoint(id) + (receive ? '/receive' : ''), { signal });
  return transferLink;
}

export async function cancelTransferLink(id) {
  const { transferLink } = await request(endpoint(id) + '/cancel', { method: 'POST' });
  return transferLink;
}

export async function receiveTransferLink(id) {
  const { transferLink } = await request(endpoint(id) + '/receive', { method: 'POST' });
  return transferLink;
}

const deadlineFormatter = new Intl.DateTimeFormat('ja-JP', {
  month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit',
});

/** リンクをコピーしたときに一緒に貼り付けられる文(請求の getShareText と同じ形) */
export function getTransferShareText(link) {
  return [
    `${link.senderName}さんから${formatYen(link.amount)}の送金が届いています。`,
    ...(link.message ? [`メッセージ:${link.message}`] : []),
    `受け取り期限:${deadlineFormatter.format(new Date(link.expiresAt))}`,
    '',
    getTransferReceiveUrl(link.transferLinkId),
  ].join('\n');
}

export function getTransferReceiveUrl(id) {
  return new URL('/receive/' + encodeURIComponent(id), window.location.origin).href;
}
