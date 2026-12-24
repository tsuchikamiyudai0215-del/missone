// 請求APIの窓口。ID・日時はサーバーが確定する。
import { formatYen } from '../utils.js';
import { apiFetch } from './session.js';

// POST /api/payment-requests: { amount, message, requesterAccountNumber } -> { paymentRequest }
// GET /api/payment-requests/:paymentRequestId -> { paymentRequest }
// POST /api/payment-requests/:paymentRequestId/pay: { payerAccountNumber } -> { paymentRequest }
// POST /api/payment-requests/:paymentRequestId/reissue: { requesterAccountNumber } -> { paymentRequest }

function readRequest(payload) {
  const request = payload?.paymentRequest ?? payload?.request;
  if (!request || typeof request.paymentRequestId !== 'string' || !request.paymentRequestId ||
      !Number.isSafeInteger(request.amount) || request.amount < 1 ||
      typeof request.message !== 'string' ||
      typeof request.requesterAccountNumber !== 'string' ||
      typeof request.createdAt !== 'string' || !Number.isFinite(Date.parse(request.createdAt))) {
    throw new Error('請求情報を確認できませんでした。');
  }
  return request;
}

async function requestJson(url, options) {
  let response;
  try {
    response = await apiFetch(url, { cache: 'no-store', ...options });
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    throw new Error('サーバーに接続できません。通信状況を確認してください。');
  }
  let payload;
  try {
    payload = await response.json();
  } catch {
    throw new Error('請求サーバーから正しい応答を取得できませんでした。');
  }
  if (!response.ok) {
    throw new Error(typeof payload?.error === 'string' ? payload.error : '請求処理に失敗しました。');
  }
  return readRequest(payload);
}

export function createPaymentRequest({ amount, message, requesterAccountNumber }) {
  return requestJson('/api/payment-requests', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ amount, message, requesterAccountNumber }),
  });
}

export async function getPaymentRequest(paymentRequestId, signal) {
  const request = await requestJson('/api/payment-requests/' + encodeURIComponent(paymentRequestId), { signal });
  if (request.paymentRequestId !== paymentRequestId) throw new Error('請求情報を確認できませんでした。');
  return request;
}

/** 期限切れの請求を、同じ内容の新しい請求として作り直す */
export function reissuePaymentRequest(paymentRequestId, requesterAccountNumber) {
  return requestJson('/api/payment-requests/' + encodeURIComponent(paymentRequestId) + '/reissue', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ requesterAccountNumber }),
  });
}

/** 請求した人への通知一覧。includeSeen なら確認済みのバナーも含める。 */
export async function getRequestNotices(requesterAccountNumber, { includeSeen = false } = {}) {
  const response = await apiFetch('/api/request-notices?requesterAccountNumber=' + encodeURIComponent(requesterAccountNumber) + (includeSeen ? '&includeSeen=1' : ''),
    { cache: 'no-store' });
  if (!response.ok) throw new Error('お知らせを取得できませんでした。');
  return (await response.json()).notices;
}

export async function markNoticeSeen({ paymentRequestId, kind }, requesterAccountNumber, { hide = false } = {}) {
  const response = await apiFetch('/api/request-notices/' + encodeURIComponent(paymentRequestId) + '/seen', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ requesterAccountNumber, kind, hide }),
  });
  if (!response.ok) throw new Error('お知らせを確認済みにできませんでした。');
}

export const deadlineFormatter = new Intl.DateTimeFormat('ja-JP', {
  month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit',
});

/** リンクをコピーしたときに一緒に貼り付けられる文。48時間を過ぎたら催促の文になる */
export function getShareText(request) {
  const name = request.requester?.name || '請求者';
  const amount = formatYen(request.amount);
  return [
    request.isReminderDue
      ? `${name}さんからの${amount}の請求は、お支払いがまだのようです。`
      : `${name}さんから${amount}の請求が届いています。`,
    ...(request.message ? [`メッセージ：${request.message}`] : []),
    `お支払い期限：${deadlineFormatter.format(new Date(request.expiresAt))}`,
    '',
    getPaymentLink(request.paymentRequestId),
  ].join('\n');
}

export function getPaymentLink(paymentRequestId) {
  return new URL('/pay/' + encodeURIComponent(paymentRequestId), window.location.origin).href;
}

export async function payPaymentRequest(paymentRequestId, payerAccountNumber) {
  const request = await requestJson('/api/payment-requests/' + encodeURIComponent(paymentRequestId) + '/pay', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ payerAccountNumber }),
  });
  if (request.paymentRequestId !== paymentRequestId || request.payerAccountNumber !== payerAccountNumber ||
      !request.paidAt || !Number.isSafeInteger(request.transferId)) {
    throw new Error('支払い結果を確認できませんでした。');
  }
  return request;
}
