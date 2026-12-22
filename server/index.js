// サーバー(バック)の入り口
//
//   GET  /api/users                              … ユーザの一覧を返す
//   POST /api/transfers                          … 送金する。{ requestId, fromAccountNumber, toAccountNumber, amount, message } を受け取り、
//                                                  送金後のユーザの一覧を返す
//   GET  /api/payment-requests                   … 請求の一覧を返す(?requesterAccountNumber= で絞り込み可)
//   GET  /api/payment-requests/:paymentRequestId … 請求 1 件の詳細を返す
//
// 注意: ログイン機能はまだないので、fromAccountNumber は画面から送られた値を信じている。
//       ダミーデータで動かす開発用で、このまま一般公開してはいけない。

import express from 'express';
import { getPaymentRequest, getPaymentRequests, getUsers, transfer, TransferError } from './db.js';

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
  res.json({ paymentRequests: getPaymentRequests(requesterAccountNumber) });
});

app.get('/api/payment-requests/:paymentRequestId', (req, res) => {
  const paymentRequest = getPaymentRequest(req.params.paymentRequestId);
  if (!paymentRequest) return res.status(404).json({ error: '請求が見つかりません' });
  res.json({ paymentRequest });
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

// 予想外のエラー。詳しい内容はターミナルにだけ出す
app.use((error, req, res, next) => {
  console.error(error);
  res.status(error.status ?? 500).json({ error: 'サーバーでエラーが起きました' });
});

app.listen(PORT, '127.0.0.1', (error) => {
  if (error) throw error;
  console.log(`サーバー起動: http://localhost:${PORT}/api/users`);
});
