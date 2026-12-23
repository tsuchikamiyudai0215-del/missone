// npm run db:demo で実行する。今のデータは消さずに、画面の確認用のダミーデータを大量に足す。
//
// - 送金相手 46人、送金の履歴 300件、請求(支払済み・未払い・未入金・期限切れ・再発行)約120件
// - フレンドのつながり(お互いに登録・片方だけの登録の両方)。ばらばらに見えるが、誰が実行しても同じ組み合わせになる
// - 足した送金は「過去の履歴」なので、今の残高は変わらない
// - 足した人はログインできない(送金相手と支払者として出るだけ)
// - 元に戻すときは npm run db:reset(すべて最初のダミーデータに戻る)
// ⚠️ リポジトリは公開されているので、本物の名前・口座番号・銀行コードは書かない。
import { randomUUID } from 'node:crypto';
import { db } from './db.js';
import { seedBanks, seedUsers } from './seed.js';

const USER_COUNT = 46;
const TRANSFER_COUNT = 300;
const HOUR = 60 * 60 * 1000;

const FAMILY = [
  ['田中', 'タナカ'], ['伊藤', 'イトウ'], ['渡辺', 'ワタナベ'], ['中村', 'ナカムラ'], ['小林', 'コバヤシ'],
  ['加藤', 'カトウ'], ['吉田', 'ヨシダ'], ['松本', 'マツモト'], ['井上', 'イノウエ'], ['木村', 'キムラ'],
];
const GIVEN = [
  ['葵', 'アオイ'], ['蓮', 'レン'], ['結衣', 'ユイ'], ['大輔', 'ダイスケ'], ['さくら', 'サクラ'],
  ['健太', 'ケンタ'], ['陽菜', 'ヒナ'],
];
const BRANCHES = [['本店', '001'], ['駅前支店', '002'], ['中央支店', '003']];
const MESSAGES = ['ランチ代', 'カラオケ代', 'タクシー代', '飲み会代', '旅行の宿代', 'プレゼント代', 'チケット代', '立て替え分', ''];

const pick = (list, index) => list[index % list.length];
const amountOf = (index) => (1 + ((index * 7) % 50)) * 100;

const users = Array.from({ length: USER_COUNT }, (_, i) => {
  const [family, familyKana] = pick(FAMILY, i);
  const [given, givenKana] = pick(GIVEN, i);
  const [branchName, branchCode] = pick(BRANCHES, i);
  return {
    accountNumber: String(5100001 + i),
    name: `${family} ${given}`,
    kana: `${familyKana} ${givenKana}`,
    balance: (1 + ((i * 13) % 90)) * 1000,
    bankCode: pick(seedBanks, i).bankCode,
    branchName,
    branchCode,
    depositType: i % 6 === 5 ? '当座' : '普通',
    icon: '',
  };
});

const insertUser = db.prepare(`
  INSERT INTO users (accountNumber, name, kana, balance, bankCode, branchName, branchCode, depositType, icon)
  VALUES (:accountNumber, :name, :kana, :balance, :bankCode, :branchName, :branchCode, :depositType, :icon)
`);
const insertTransfer = db.prepare(`
  INSERT INTO transfers (requestId, amount, createdAt, fromAccountNumber, toAccountNumber, message)
  VALUES (?, ?, ?, ?, ?, ?)
`);
const insertRequest = db.prepare(`
  INSERT INTO paymentRequests
    (paymentRequestId, amount, message, requesterAccountNumber, createdAt, payerAccountNumber, transferId, paidAt, reissuedAs)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
`);

// ばらばらな数を順番に作る。FRIEND_SEED が同じなら、いつ・どのパソコンで実行しても同じ順番になる。
// 違う組み合わせにしたいときは、この数字を変える(変えたら全員が db:reset → db:demo をやり直す)
const FRIEND_SEED = 11;
let randomState = FRIEND_SEED;

/** min 以上 max 以下の整数を返す(計算の式は、数をばらばらにするための決まった形) */
function random(min, max) {
  randomState = (Math.imul(randomState, 1664525) + 1013904223) >>> 0;
  return min + Math.floor((randomState / 2 ** 32) * (max - min + 1));
}

/**
 * 50人のつながりを作る。毎回同じ組み合わせになる。
 * 元の4人どうしのつながりは seed.js で決めているので、ここでは足さない。もう作ってあれば何もしない
 */
function addFriends() {
  const added = db.prepare('SELECT 1 FROM friends WHERE accountNumber = ? OR friendAccountNumber = ?');
  if (users.some(({ accountNumber }) => added.get(accountNumber, accountNumber))) return;

  const insert = db.prepare('INSERT OR IGNORE INTO friends (accountNumber, friendAccountNumber) VALUES (?, ?)');
  const originals = new Set(seedUsers.map((user) => user.accountNumber));
  const everyone = [...seedUsers, ...users].map((user) => user.accountNumber);
  for (const me of everyone) {
    const others = everyone.filter((other) => other !== me && !(originals.has(me) && originals.has(other)));
    for (let count = random(3, 10); count > 0; count--) {
      const [other] = others.splice(random(0, others.length - 1), 1); // 同じ人を2回選ばないように抜き取る
      insert.run(me, other);
      if (random(0, 1)) insert.run(other, me); // 半分くらいは、相手からも登録されている
    }
  }
}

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

if (db.prepare('SELECT 1 FROM users WHERE accountNumber = ?').get(users[0].accountNumber)) {
  addFriends(); // フレンドの表ができる前に足した人のために、フレンドだけ足す
  console.log('46人はもう足してあるので、フレンドだけ確認しました。やり直すときは、先に npm run db:reset を実行してください');
  process.exit(0);
}

db.exec('BEGIN IMMEDIATE');
try {
  for (const user of users) insertUser.run(user);
  addFriends();

  // 送金の履歴(約60日分、古い順)。ログインできる4人が必ず送る側か受け取る側になる
  for (let i = 0; i < TRANSFER_COUNT; i++) {
    const me = pick(seedUsers, i).accountNumber;
    const other = pick(users, i * 5).accountNumber;
    const [from, to] = i % 3 === 0 ? [other, me] : [me, other];
    insertTransfer.run(randomUUID(), amountOf(i), at((TRANSFER_COUNT - i) * 5), from, to, pick(MESSAGES, i));
  }

  // 請求。ログインできる4人それぞれに、すべての状態を用意する
  seedUsers.forEach(({ accountNumber: requester }, person) => {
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
