// サーバー(バック)の入り口
//
//   POST /api/login                              … ログインする { accountNumber, password } → { token }。以後は Authorization: Bearer で token を送る
//   POST /api/passkeys/login-options、/login     … 顔・指紋でログインする
//   POST /api/logout                             … ログアウトする
//   ここから下は、ログインしていないと使えない(401)
//
//   GET  /api/users                              … ユーザの一覧を返す(残高などは自分の分だけ)
//   GET  /api/friends                            … 自分が登録しているフレンドの一覧を返す
//   GET  /api/banks                              … 銀行の一覧を返す
//   POST /api/users/icon                         … 自分のアイコンを変える。{ icon } を受け取り、ユーザの一覧を返す
//   GET  /api/recipients/search                  … 銀行コードと口座番号(7桁)から送金先を検索する
//   POST /api/transfers                          … 送金する。{ requestId, fromAccountNumber, toAccountNumber, amount, message } を受け取り、
//                                                  送金後のユーザの一覧を返す
//   GET  /api/received?after=送金ID              … その送金より後に、自分に届いたお金を返す(届いた知らせに使う)
//   GET  /api/payment-requests                   … 請求の一覧を返す(自分が作った分だけ)
//   GET  /api/payment-requests/:paymentRequestId … 請求 1 件の詳細を返す
//   POST /api/payment-requests                   … 請求を作る
//   POST /api/payment-requests/:paymentRequestId/pay     … 請求を支払う
//   POST /api/payment-requests/:paymentRequestId/reissue … 期限切れ請求を1回だけ再発行する
//
//   GET  /api/splits              … 自分が作った割り勘の一覧を返す
//   POST /api/splits              … 割り勘を作る { name, totalAmount, peopleCount }
//   GET  /api/splits/:splitId     … 割り勘 1 件を返す(誰が払ったかは、作った人にだけ返す)
//   POST /api/splits/:splitId/pay … 割り勘の1人分を払う
//
//   POST /api/tap               … かざして送金(くわしくは server/tap.js)
//
//   POST /api/requests          … 請求を作る { amount, message, requesterAccountNumber }
//   GET  /api/requests/:paymentRequestId … 請求を取得する
//
// 送金元・請求者・支払者は、画面から送られた値ではなく、ログインしている人(req.accountNumber)にする。
// 注意: ダミーデータで動かす開発用で、このまま一般公開してはいけない。

import express from 'express';
import { login, logout, requireLogin } from './auth.js';
import { passkeyLoginRouter, passkeyRouter } from './passkeys.js';
import { transferLinksRouter } from './transferLinks.js';
import { tapRouter } from './tap.js';
import { findRecipientByAccount, getBanks, getFriends, getUsers, transfer, TransferError, createPaymentRequest, getPaymentRequest, getPaymentRequests, getPreviousRequests, payPaymentRequest, PaymentRequestError, reissuePaymentRequest, getRequestNotices, markNoticeSeen, createSplit, getSplit, getSplits, paySplit, SplitError, getTransactionHistory, getReceived, updateIcon } from './db.js';

const PORT = 3000; // 変えるときは vite.config.js の proxy も直す

const app = express();
app.use(express.json());

const toPublicUser = ({ accountNumber, name, icon }) => ({ accountNumber, name, icon });

app.post('/api/login', (req, res) => {
  const { accountNumber, password } = req.body ?? {};
  if (typeof accountNumber !== 'string' || !/^\d{7}$/.test(accountNumber) ||
      typeof password !== 'string' || !/^\d{4}$/.test(password)) {
    return res.status(400).json({ error: '口座番号は7桁、パスワードは4桁の数字で入力してください。' });
  }
  const result = login(accountNumber, password);
  if (result.error) return res.status(result.status).json({ error: result.error });
  res.set('Cache-Control', 'no-store').json({ token: result.token });
});

app.post('/api/logout', (req, res) => {
  logout(req);
  res.json({ ok: true });
});

// 顔・指紋でのログイン。登録(passkeyRouter)は、ログインした後だけできる
app.use('/api/passkeys', passkeyLoginRouter);

app.use('/api', requireLogin);
app.use('/api/passkeys', passkeyRouter);
app.use('/api/transfer-links', transferLinksRouter);
app.use('/api/tap', tapRouter);

/** 自分は全部の項目、他の人は名前・アイコン・口座番号だけを返す */
function sendUsers(req, res, status = 200) {
  const users = getUsers().map((user) => (user.accountNumber === req.accountNumber ? user : toPublicUser(user)));
  res.status(status).set('Cache-Control', 'no-store').json({ users, currentAccountNumber: req.accountNumber });
}

app.get('/api/users', (req, res) => sendUsers(req, res));

// 選べるアイコン(src/components/IconDialog.jsx と合わせる)。空は「名前の1文字目」
const ICON_PATTERN = /^(\/provided\/human[1-6]\.png\.png)?$/;

app.post('/api/users/icon', (req, res) => {
  const { icon } = req.body ?? {};
  // 決まった画像だけを受け付ける(外部の画像の URL などを、他の人の画面に出させないため)
  if (typeof icon !== 'string' || !ICON_PATTERN.test(icon)) {
    return res.status(400).json({ error: 'このアイコンは選べません。' });
  }
  updateIcon(req.accountNumber, icon);
  sendUsers(req, res);
});

app.get('/api/friends', (req, res) => {
  res.set('Cache-Control', 'no-store').json({ friends: getFriends(req.accountNumber) });
});

app.get('/api/banks', (req, res) => {
  res.set('Cache-Control', 'no-store').json({ banks: getBanks() });
});

app.get('/api/recipients/search', (req, res) => {
  const bankCode = typeof req.query.bankCode === 'string' ? req.query.bankCode.trim() : '';
  const accountNumber = typeof req.query.accountNumber === 'string' ? req.query.accountNumber.trim() : '';
  if (!bankCode) {
    return res.status(400).json({ error: '銀行を選択してください。' });
  }
  if (!/^\d{7}$/.test(accountNumber)) {
    return res.status(400).json({ error: '口座番号は7桁の数字で入力してください。' });
  }
  const recipient = findRecipientByAccount({ bankCode, accountNumber });
  if (recipient && recipient.accountNumber === req.accountNumber) {
    return res.status(400).json({ error: '自分の口座には送金できません。' });
  }
  res.set('Cache-Control', 'no-store').json({ recipient });
});

app.get('/api/history', (req, res) => {
  res.set('Cache-Control', 'no-store').json({ items: getTransactionHistory(req.accountNumber) });
});

app.get('/api/received', (req, res) => {
  const after = /^\d{1,15}$/.test(req.query.after) ? Number(req.query.after) : null;
  res.set('Cache-Control', 'no-store').json(getReceived(req.accountNumber, after));
});

app.get('/api/payment-requests', (req, res) => {
  res.set('Cache-Control', 'no-store').json({ paymentRequests: getPaymentRequests(req.accountNumber) });
});

app.get('/api/payment-requests/:paymentRequestId', (req, res) => {
  const paymentRequest = getPaymentRequest(req.params.paymentRequestId);
  if (!paymentRequest) return res.status(404).json({ error: '請求が見つかりません。' });
  // 再発行する前の請求は、請求した本人にだけ見せる
  if (paymentRequest.requesterAccountNumber === req.accountNumber) {
    paymentRequest.previousRequests = getPreviousRequests(paymentRequest.paymentRequestId);
  }
  res.set('Cache-Control', 'no-store').json({ paymentRequest });
});

app.post('/api/payment-requests/:paymentRequestId/pay', (req, res) => {
  try {
    const paymentRequest = payPaymentRequest({
      paymentRequestId: req.params.paymentRequestId,
      payerAccountNumber: req.accountNumber,
    });
    res.set('Cache-Control', 'no-store').json({ paymentRequest });
  } catch (error) {
    if (error instanceof PaymentRequestError) return res.status(error.status ?? 400).json({ error: error.message });
    throw error;
  }
});

app.post('/api/transfers', (req, res) => {
  const { requestId, toAccountNumber, amount, message = '' } = req.body ?? {};
  if (
    typeof requestId !== 'string' ||
    requestId === '' ||
    requestId.length > 100 ||
    typeof toAccountNumber !== 'string' ||
    typeof amount !== 'number' ||
    typeof message !== 'string'
  ) {
    return res.status(400).json({ error: '送金の内容が正しくありません。' });
  }
  const trimmedMessage = message.trim();
  if (trimmedMessage.length > 100) {
    return res.status(400).json({ error: 'メッセージは100文字以内で入力してください。' });
  }
  try {
    transfer({ requestId, fromAccountNumber: req.accountNumber, toAccountNumber, amount, message: trimmedMessage });
  } catch (error) {
    if (error instanceof TransferError) return res.status(400).json({ error: error.message });
    throw error;
  }
  sendUsers(req, res, 201);
});

function handleCreatePaymentRequest(req, res, responseKey) {
  const { amount, message = '' } = req.body ?? {};
  try {
    const request = createPaymentRequest({ amount, message, requesterAccountNumber: req.accountNumber });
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
      requesterAccountNumber: req.accountNumber,
    });
    res.status(201).set('Cache-Control', 'no-store').json({ paymentRequest });
  } catch (error) {
    sendPaymentRequestError(res, error);
  }
});

// 請求した人への通知。includeSeen=1 で確認済みのバナーも取得する。
app.get('/api/request-notices', (req, res) => {
  res.set('Cache-Control', 'no-store').json({ notices: getRequestNotices(req.accountNumber, { includeSeen: req.query.includeSeen === '1' }) });
});

// 通知を見たことを記録する。hide=true なら同じ種類のバナーも非表示にする。
app.post('/api/request-notices/:paymentRequestId/seen', (req, res) => {
  try {
    markNoticeSeen({
      paymentRequestId: req.params.paymentRequestId,
      requesterAccountNumber: req.accountNumber,
      kind: req.body?.kind,
      hide: req.body?.hide === true,
    });
    res.json({ ok: true });
  } catch (error) {
    sendPaymentRequestError(res, error);
  }
});

// 割り勘
const sendSplit = (res, split, status = 200) => res.status(status).set('Cache-Control', 'no-store').json({ split });

function sendSplitError(res, error) {
  if (!(error instanceof SplitError)) throw error;
  res.status(error.status).json({ error: error.message });
}

app.get('/api/splits', (req, res) => {
  res.set('Cache-Control', 'no-store').json({ splits: getSplits(req.accountNumber) });
});

app.post('/api/splits', (req, res) => {
  const { name, totalAmount, peopleCount } = req.body ?? {};
  try {
    sendSplit(res, createSplit({ name, totalAmount, peopleCount, organizerAccountNumber: req.accountNumber }), 201);
  } catch (error) {
    sendSplitError(res, error);
  }
});

app.get('/api/splits/:splitId', (req, res) => {
  const split = getSplit(req.params.splitId, req.accountNumber);
  if (!split) return res.status(404).json({ error: '割り勘が見つかりません。' });
  sendSplit(res, split);
});

app.post('/api/splits/:splitId/pay', (req, res) => {
  try {
    sendSplit(res, paySplit({ splitId: req.params.splitId, payerAccountNumber: req.accountNumber }));
  } catch (error) {
    sendSplitError(res, error);
  }
});

// 予想外のエラー。詳しい内容はターミナルにだけ出す
app.use((error, req, res, next) => {
  console.error(error);
  res.status(error.status ?? 500).json({ error: 'サーバーでエラーが起きました。' });
});

app.listen(PORT, '127.0.0.1', (error) => {
  if (error) throw error;
  console.log(`サーバー起動: http://localhost:${PORT}/api/users`);
});
