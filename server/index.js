// サーバー(バック)の入り口。ログインを確かめて、機能ごとのフォルダーの受付(api.js)につなぐ
//
//   users/ 人・残高   transfers/ 送金   requests/ 請求   transferLinks/ 送金リンク   splits/ 割り勘   history/ 履歴
//   どのフォルダーも、api.js が受付、data.js が DB の読み書き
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
import { tapRouter } from './tap.js';
import { historyRouter } from './history/api.js';
import { requestsRouter } from './requests/api.js';
import { splitsRouter } from './splits/api.js';
import { transferLinksRouter } from './transferLinks/api.js';
import { transfersRouter } from './transfers/api.js';
import { usersRouter } from './users/api.js';

const PORT = 3000; // 変えるときは vite.config.js の proxy も直す

const app = express();
app.use(express.json());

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

app.use('/api', usersRouter);
app.use('/api', transfersRouter);
app.use('/api', requestsRouter);
app.use('/api', splitsRouter);
app.use('/api', historyRouter);

// 予想外のエラー。詳しい内容はターミナルにだけ出す
app.use((error, req, res, next) => {
  console.error(error);
  res.status(error.status ?? 500).json({ error: 'サーバーでエラーが起きました。' });
});

app.listen(PORT, '127.0.0.1', (error) => {
  if (error) throw error;
  console.log(`サーバー起動: http://localhost:${PORT}/api/users`);
});
