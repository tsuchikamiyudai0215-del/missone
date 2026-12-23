// サーバー(バック)の入り口
//
//   GET  /api/users                              … ユーザの一覧を返す
//   POST /api/transfers                          … 送金する。{ requestId, fromAccountNumber, toAccountNumber, amount, message } を受け取り、
//                                                  送金後のユーザの一覧を返す
//   GET  /api/payment-requests                   … 請求の一覧を返す(?requesterAccountNumber= で絞り込み可)
//   GET  /api/payment-requests/:paymentRequestId … 請求 1 件の詳細を返す
//   POST /api/payment-requests                   … 請求を作る
//   POST /api/payment-requests/:paymentRequestId/pay     … 請求を支払う
//   POST /api/payment-requests/:paymentRequestId/reissue … 期限切れ請求を1回だけ再発行する
//
//   POST /api/requests          … 請求を作る { amount, message, requesterAccountNumber }
//   GET  /api/requests/:paymentRequestId … 請求を取得する
//
// 注意: ログイン機能はまだないので、送金元・請求者の口座番号は画面から送られた値を使っている。
//       ダミーデータで動かす開発用で、このまま一般公開してはいけない。

import express from 'express';
import { getUsers, transfer, TransferError, createPaymentRequest, getPaymentRequest, getPaymentRequests, payPaymentRequest, PaymentRequestError, reissuePaymentRequest, getRequestNotices, markNoticeSeen } from './db.js';

const PORT = 3000; // 変えるときは vite.config.js の proxy も直す

const app = express();
app.use(express.json());

app.get('/api/users', (req, res) => {
  res.json({ users: getUsers() });
});

app.get('/api/payment-requests', (req, res) => {
  const requesterAccountNumber =
    typeof req.query.requesterAccountNumber === 'string' && req.query.requesterAccountNumber !== ''
      ? req.query.requesterAccountNumber
      : undefined;
  res.set('Cache-Control', 'no-store').json({ paymentRequests: getPaymentRequests(requesterAccountNumber) });
});

app.get('/api/payment-requests/:paymentRequestId', (req, res) => {
  const paymentRequest = getPaymentRequest(req.params.paymentRequestId);
  if (!paymentRequest) return res.status(404).json({ error: '請求が見つかりません' });
  res.set('Cache-Control', 'no-store').json({ paymentRequest });
});

app.post('/api/payment-requests/:paymentRequestId/pay', (req, res) => {
  try {
    const paymentRequest = payPaymentRequest({
      paymentRequestId: req.params.paymentRequestId,
      payerAccountNumber: req.body?.payerAccountNumber,
    });
    res.set('Cache-Control', 'no-store').json({ paymentRequest });
  } catch (error) {
    if (error instanceof PaymentRequestError) return res.status(error.status ?? 400).json({ error: error.message });
    throw error;
  }
});

app.post('/api/transfers', (req, res) => {
  const { requestId, fromAccountNumber, toAccountNumber, amount, message = '' } = req.body ?? {};
  if (
    typeof requestId !== 'string' ||
    requestId === '' ||
    requestId.length > 100 ||
    typeof fromAccountNumber !== 'string' ||
    typeof toAccountNumber !== 'string' ||
    typeof amount !== 'number' ||
    typeof message !== 'string'
  ) {
    return res.status(400).json({ error: '送金の内容が正しくありません' });
  }
  const trimmedMessage = message.trim();
  if (trimmedMessage.length > 100) {
    return res.status(400).json({ error: 'メッセージは100文字以内で入力してください' });
  }
  try {
    transfer({ requestId, fromAccountNumber, toAccountNumber, amount, message: trimmedMessage });
  } catch (error) {
    if (error instanceof TransferError) return res.status(400).json({ error: error.message });
    throw error;
  }
  res.status(201).json({ users: getUsers() });
});

function handleCreatePaymentRequest(req, res, responseKey) {
  const { amount, message = '', requesterAccountNumber } = req.body ?? {};
  try {
    const request = createPaymentRequest({ amount, message, requesterAccountNumber });
    res.status(201).json({ [responseKey]: request });
  } catch (error) {
    if (error instanceof PaymentRequestError) return res.status(400).json({ error: error.message });
    throw error;
  }
}

app.post('/api/payment-requests', (req, res) => handleCreatePaymentRequest(req, res, 'paymentRequest'));
app.post('/api/requests', (req, res) => handleCreatePaymentRequest(req, res, 'request'));

app.get('/api/requests/:paymentRequestId', (req, res) => {
  const { paymentRequestId } = req.params;
  if (paymentRequestId.length > 100) {
    return res.status(400).json({ error: '請求IDが正しくありません。' });
  }
  const request = getPaymentRequest(paymentRequestId);
  if (!request) return res.status(404).json({ error: '請求情報が見つかりません。' });
  res.set('Cache-Control', 'no-store').json({ request });
});

function sendPaymentRequestError(res, error) {
  if (!(error instanceof PaymentRequestError)) throw error;
  res.status(error.status ?? 400).json({ error: error.message });
}

// 期限切れの請求を再発行する { requesterAccountNumber } → 新しい請求を返す
app.post('/api/payment-requests/:paymentRequestId/reissue', (req, res) => {
  try {
    const paymentRequest = reissuePaymentRequest({
      paymentRequestId: req.params.paymentRequestId,
      requesterAccountNumber: req.body?.requesterAccountNumber,
    });
    res.status(201).set('Cache-Control', 'no-store').json({ paymentRequest });
  } catch (error) {
    sendPaymentRequestError(res, error);
  }
});

// 請求した人への通知(48時間たっても未払い・72時間で期限切れ)のうち、まだ見ていないもの
app.get('/api/request-notices', (req, res) => {
  res.set('Cache-Control', 'no-store').json({ notices: getRequestNotices(String(req.query.requesterAccountNumber ?? '')) });
});

// 通知を見たことを記録する { requesterAccountNumber, kind }
app.post('/api/request-notices/:paymentRequestId/seen', (req, res) => {
  try {
    markNoticeSeen({
      paymentRequestId: req.params.paymentRequestId,
      requesterAccountNumber: req.body?.requesterAccountNumber,
      kind: req.body?.kind,
    });
    res.json({ ok: true });
  } catch (error) {
    sendPaymentRequestError(res, error);
  }
});

// 予想外のエラー。詳しい内容はターミナルにだけ出す
app.use((error, req, res, next) => {
  console.error(error);
  res.status(error.status ?? 500).json({ error: 'サーバーでエラーが起きました' });
});

app.listen(PORT, '127.0.0.1', (error) => {
  if (error) throw error;
  console.log(`サーバー起動: http://localhost:${PORT}/api/users`);
});
