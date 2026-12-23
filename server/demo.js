// npm run db:demo で実行する。今のデータは消さずに、送金の履歴と請求を大量に足す。
//
// - 人とフレンドは seed.js のデータが DB に登録されるので、ここでは足さない
// - 送金の履歴 300件、請求(支払済み・未払い・未入金・期限切れ・再発行)約120件。
//   請求の状態は作った日時で決まるので、実行した時刻から逆算して日時を付ける
// - 足した送金は「過去の履歴」なので、今の残高は変わらない
// - 元に戻すときは npm run db:reset
import { randomUUID } from 'node:crypto';
import { db } from './db.js';
import { seedPasswords, seedUsers } from './seed.js';

const TRANSFER_COUNT = 300;
const HOUR = 60 * 60 * 1000;

const MESSAGES = ['ランチ代', 'カラオケ代', 'タクシー代', '飲み会代', '旅行の宿代', 'プレゼント代', 'チケット代', '立て替え分', ''];

// ログインできる4人と、それ以外の46人(どちらも seed.js のデータ)
const members = seedUsers.filter((user) => user.accountNumber in seedPasswords);
const users = seedUsers.filter((user) => !(user.accountNumber in seedPasswords));

const pick = (list, index) => list[index % list.length];
const amountOf = (index) => (1 + ((index * 7) % 50)) * 100;

const insertTransfer = db.prepare(`
  INSERT INTO transfers (requestId, amount, createdAt, fromAccountNumber, toAccountNumber, message)
  VALUES (?, ?, ?, ?, ?, ?)
`);
const insertRequest = db.prepare(`
  INSERT INTO paymentRequests
    (paymentRequestId, amount, message, requesterAccountNumber, createdAt, payerAccountNumber, transferId, paidAt, reissuedAs)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
`);

const now = Date.now();
const at = (hoursAgo) => new Date(now - hoursAgo * HOUR).toISOString();

/** 請求を1件足す。paidHoursAgo を渡すと、支払いの送金も一緒に足す */
function addRequest({ requester, amount, message, hoursAgo, payer = null, paidHoursAgo = null, reissuedAs = null }) {
  const id = randomUUID();
  const paidAt = payer ? at(paidHoursAgo) : null;
  const transferId = payer
    ? insertTransfer.run(randomUUID(), amount, paidAt, payer, requester, message).lastInsertRowid
    : null;
  insertRequest.run(id, amount, message, requester, at(hoursAgo), payer, transferId, paidAt, reissuedAs);
  return id;
}

const [firstUser] = users;
if (db.prepare('SELECT 1 FROM transfers WHERE fromAccountNumber = ? OR toAccountNumber = ?').get(firstUser.accountNumber, firstUser.accountNumber)) {
  console.log('送金と請求はもう足してあります。やり直すときは、先に npm run db:reset を実行してください');
  process.exit(0);
}

db.exec('BEGIN IMMEDIATE');
try {
  // 送金の履歴(約60日分、古い順)。ログインできる4人が必ず送る側か受け取る側になる
  for (let i = 0; i < TRANSFER_COUNT; i++) {
    const me = pick(members, i).accountNumber;
    const other = pick(users, i * 5).accountNumber;
    const [from, to] = i % 3 === 0 ? [other, me] : [me, other];
    insertTransfer.run(randomUUID(), amountOf(i), at((TRANSFER_COUNT - i) * 5), from, to, pick(MESSAGES, i));
  }

  // 請求。ログインできる4人それぞれに、すべての状態を用意する
  members.forEach(({ accountNumber: requester }, person) => {
    let n = person * 31;
    const add = (options) => {
      n += 1;
      return addRequest({ requester, amount: amountOf(n), message: pick(MESSAGES, n), ...options });
    };
    const payer = () => pick(users, n * 3).accountNumber;
    for (let i = 0; i < 14; i++) add({ hoursAgo: 100 + i * 40, payer: payer(), paidHoursAgo: 90 + i * 40 }); // 支払済み
    for (let i = 0; i < 5; i++) add({ hoursAgo: 2 + i * 8 }); // 未払い(48時間まで)
    for (let i = 0; i < 3; i++) add({ hoursAgo: 50 + i * 5 }); // 未入金(48〜72時間)
    for (let i = 0; i < 3; i++) add({ hoursAgo: 80 + i * 20 }); // 期限切れ
    // 再発行したもの: 1回再発行して支払済み / 2回再発行して未払い
    const same = { amount: 2000 + person * 500, message: '再発行した請求' };
    const paid = add({ ...same, hoursAgo: 60, payer: payer(), paidHoursAgo: 40 });
    add({ ...same, hoursAgo: 140, reissuedAs: paid });
    const latest = add({ ...same, amount: 3000, hoursAgo: 10 });
    const second = add({ ...same, amount: 3000, hoursAgo: 90, reissuedAs: latest });
    add({ ...same, amount: 3000, hoursAgo: 170, reissuedAs: second });
  });
  db.exec('COMMIT');
} catch (error) {
  db.exec('ROLLBACK');
  throw error;
}

const count = (table) => db.prepare(`SELECT COUNT(*) AS c FROM ${table}`).get().c;
console.log(`ダミーデータを足しました: 利用者 ${count('users')}人 / 送金 ${count('transfers')}件 / 請求 ${count('paymentRequests')}件 / フレンド ${count('friends')}件`);
