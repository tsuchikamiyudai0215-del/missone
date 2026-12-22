// 請求APIの窓口。ID・日時はサーバーが確定する。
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
    response = await fetch(url, { cache: 'no-store', ...options });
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

export function reissuePaymentRequest(paymentRequestId, requesterAccountNumber) {
  return requestJson('/api/payment-requests/' + encodeURIComponent(paymentRequestId) + '/reissue', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ requesterAccountNumber }),
  });
}
