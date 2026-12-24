// データベース(SQLite)の読み書き
//
// データは server/data.db というファイルに保存される(Git には上がらない)。
// SQL を書くのはこのファイルだけにする。

import { DatabaseSync } from 'node:sqlite';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { calculateSplit, formatYen, MAX_AMOUNT, validateAmount } from '../src/utils.js';
import { seedBanks, seedFriends, seedUsers } from './seed.js';

// テーブルの形を変えたら 1 増やす。次の起動時に、古い DB がダミーデータで作り直される
const SCHEMA_VERSION = 8;

// 請求リンクの期限。48時間で「まだ払われていない」と知らせ、72時間で無効にする。
// 動作確認で短くしたいときは、.env に REQUEST_HOUR_MS=1000 と書く(1時間を1秒にする)
const HOUR = Number(process.env.REQUEST_HOUR_MS) || 60 * 60 * 1000;
const REMIND_AFTER = 48 * HOUR;
const EXPIRE_AFTER = 72 * HOUR;
const TRANSFER_LINK_LIFETIME = 72 * 60 * 60 * 1000;

// timeout: 他のプログラムが DB を使っているとき、すぐ失敗せずに最大 5 秒待つ
const db = new DatabaseSync(fileURLToPath(new URL('./data.db', import.meta.url)), { timeout: 5000 });

const CREATE_TABLES = `
  -- ユーザー(主キー: 口座番号)
  CREATE TABLE users (
    accountNumber TEXT PRIMARY KEY NOT NULL,               -- 口座番号
    name          TEXT NOT NULL,                           -- 名前
    kana          TEXT NOT NULL,                           -- フリガナ
    balance       INTEGER NOT NULL CHECK (balance >= 0),   -- 残高
    bankCode      TEXT NOT NULL,                           -- 銀行コード
    branchName    TEXT NOT NULL,                           -- 支店名
    branchCode    TEXT NOT NULL,                           -- 支店番号
    depositType   TEXT NOT NULL,                           -- 預金方式(普通・当座)
    icon          TEXT NOT NULL DEFAULT ''                 -- アイコン情報
  );

  -- 取引情報(主キー: 送金ID)
  CREATE TABLE transfers (
    transferId        INTEGER PRIMARY KEY AUTOINCREMENT,                  -- 送金ID
    requestId         TEXT NOT NULL UNIQUE,                               -- 受付番号(二重送金を防ぐ)
    amount            INTEGER NOT NULL CHECK (amount > 0),                -- 金額
    createdAt         TEXT NOT NULL,                                      -- 日時
    fromAccountNumber TEXT NOT NULL REFERENCES users(accountNumber),      -- 送金元
    toAccountNumber   TEXT NOT NULL REFERENCES users(accountNumber),      -- 送金先
    message           TEXT NOT NULL DEFAULT ''                            -- メッセージ(任意)
  );

  -- 請求情報(主キー: 請求ID。1請求につき1人が支払い可能、未払い時は支払関連項目が NULL)
  CREATE TABLE paymentRequests (
    paymentRequestId       TEXT PRIMARY KEY NOT NULL,                      -- 請求ID
    amount                 INTEGER NOT NULL CHECK (amount > 0),            -- 請求金額
    message                TEXT NOT NULL DEFAULT '',                       -- メッセージ(任意)
    requesterAccountNumber TEXT NOT NULL REFERENCES users(accountNumber),  -- 請求者の口座番号
    createdAt              TEXT NOT NULL,                                  -- 請求作成日時
    payerAccountNumber     TEXT REFERENCES users(accountNumber),           -- 支払者の口座番号(未払い時は NULL)
    transferId             INTEGER UNIQUE REFERENCES transfers(transferId),-- 対応する送金取引ID(未払い時は NULL)
    paidAt                 TEXT,                                           -- 支払い日時(未払い時は NULL)
    reissuedAs             TEXT REFERENCES paymentRequests(paymentRequestId), -- 再発行した先の請求ID
    reminderSeenAt         TEXT,                                           -- 48時間の通知を見た日時
    expirySeenAt           TEXT,                                           -- 72時間(期限切れ)の通知を見た日時
    reminderHiddenAt       TEXT,                                           -- 48時間バナーを非表示にした日時
    expiryHiddenAt         TEXT                                            -- 72時間バナーを非表示にした日時
  );
`;

// 銀行(主キー: 銀行コード)。ユーザーの bankCode から銀行名を引くために使う。
// ユーザーの表とは別に用意するので、足しても残高や送金履歴は消えない
db.exec(`
  CREATE TABLE IF NOT EXISTS banks (
    bankCode TEXT PRIMARY KEY NOT NULL,  -- 銀行コード
    name     TEXT NOT NULL               -- 銀行名
  );
`);
const saveBank = db.prepare(`
  INSERT INTO banks (bankCode, name) VALUES (:bankCode, :name)
  ON CONFLICT (bankCode) DO UPDATE SET name = excluded.name
`);
for (const bank of seedBanks) saveBank.run(bank);

// ログイン(auth.js)からも同じ DB を使えるようにする
export { db };

/** 途中で失敗したら全部なかったことにする(片方の残高だけ変わるのを防ぐ) */
function transaction(work) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = work();
    db.exec('COMMIT');
    return result;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

/** ユーザー・取引情報・請求関連のテーブルを作り直して、ダミーデータを入れる(今までのデータは消える) */
export function resetData() {
  transaction(() => {
    db.exec(`
      DROP TABLE IF EXISTS splitPayments;
      DROP TABLE IF EXISTS splits;
      DROP TABLE IF EXISTS transferLinks;
      DROP TABLE IF EXISTS friends;
      DROP TABLE IF EXISTS requestPayments;
      DROP TABLE IF EXISTS paymentRequests;
      DROP TABLE IF EXISTS transfers;
      DROP TABLE IF EXISTS users;
    `);
    db.exec(CREATE_TABLES);
    createFriendsTable();
    createSplitTables();
    createTransferLinksTable();
    addMissingSeedData();
    db.exec(`PRAGMA user_version = ${SCHEMA_VERSION}`);
  });
}

/** フレンドの表がなければ作る。今までの表とは別に足すので、残高・送金履歴・請求は消えない */
function createFriendsTable() {
  db.exec(`
    -- フレンド(主キー: 自分と友達の組)。1行が「accountNumber の人が friendAccountNumber の人を登録している」を表す。
    -- 片方だけの登録もあるので、お互いに登録しているときは向きを逆にした2行になる
    CREATE TABLE IF NOT EXISTS friends (
      accountNumber       TEXT NOT NULL REFERENCES users(accountNumber) ON DELETE CASCADE,  -- 自分
      friendAccountNumber TEXT NOT NULL REFERENCES users(accountNumber) ON DELETE CASCADE,  -- 友達
      PRIMARY KEY (accountNumber, friendAccountNumber),
      CHECK (accountNumber <> friendAccountNumber)
    );
  `);
}

/** 割り勘の表がなければ作る。フレンドと同じく別の表なので、今までのデータは消えない */
function createSplitTables() {
  db.exec(`
    -- 割り勘(主キー: 割り勘ID)。リンクは1つで、peopleCount - 1 人分の枠がある
    CREATE TABLE IF NOT EXISTS splits (
      splitId                TEXT PRIMARY KEY NOT NULL,                      -- 割り勘ID
      name                   TEXT NOT NULL,                                  -- 名前(例: 忘年会)
      totalAmount            INTEGER NOT NULL CHECK (totalAmount > 0),       -- 合計金額
      peopleCount            INTEGER NOT NULL CHECK (peopleCount >= 2),      -- 人数(作った人を含む)
      amountPerPerson        INTEGER NOT NULL CHECK (amountPerPerson > 0),   -- 1人分の金額
      organizerAccountNumber TEXT NOT NULL REFERENCES users(accountNumber),  -- 作った人(幹事)の口座番号
      createdAt              TEXT NOT NULL                                   -- 作成日時
    );
    -- 割り勘の支払い(主キー: 割り勘と払った人の組)。1行が埋まった枠1つ。同じ人は2回払えない
    CREATE TABLE IF NOT EXISTS splitPayments (
      splitId            TEXT NOT NULL REFERENCES splits(splitId),               -- 割り勘ID
      payerAccountNumber TEXT NOT NULL REFERENCES users(accountNumber),          -- 払った人の口座番号
      transferId         INTEGER NOT NULL UNIQUE REFERENCES transfers(transferId), -- 対応する送金ID
      paidAt             TEXT NOT NULL,                                          -- 支払い日時
      PRIMARY KEY (splitId, payerAccountNumber)
    );
  `);
}

// 既存のDBに独立したテーブルを追加する。残高や他の履歴は移行不要。
function createTransferLinksTable() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS transferLinks (
      transferLinkId       TEXT PRIMARY KEY NOT NULL,
      creationId          TEXT NOT NULL,
      fromAccountNumber   TEXT NOT NULL REFERENCES users(accountNumber),
      amount              INTEGER NOT NULL CHECK (amount > 0),
      message             TEXT NOT NULL,
      createdAt           TEXT NOT NULL,
      expiresAt           TEXT NOT NULL,
      cancelledAt         TEXT,
      toAccountNumber     TEXT REFERENCES users(accountNumber),
      transferId          INTEGER UNIQUE REFERENCES transfers(transferId),
      UNIQUE (fromAccountNumber, creationId),
      CHECK ((transferId IS NULL) = (toAccountNumber IS NULL)),
      CHECK (cancelledAt IS NULL OR transferId IS NULL),
      CHECK (fromAccountNumber <> toAccountNumber)
    );
    CREATE INDEX IF NOT EXISTS transferLinks_active
      ON transferLinks (fromAccountNumber, expiresAt)
      WHERE cancelledAt IS NULL AND transferId IS NULL;
  `);
}

/**
 * seed.js の人のうち、まだ DB にいない人を登録する。今いる人の残高などは変えない。
 * 新しく登録した人がいたとき(とフレンドが空のとき)だけ、フレンドのつながりも登録する
 */
function addMissingSeedData() {
  const insertUser = db.prepare(`
    INSERT OR IGNORE INTO users
      (accountNumber, name, kana, balance, bankCode, branchName, branchCode, depositType, icon)
    VALUES
      (:accountNumber, :name, :kana, :balance, :bankCode, :branchName, :branchCode, :depositType, :icon)
  `);
  let added = 0;
  for (const user of seedUsers) added += insertUser.run(user).changes;
  if (added === 0 && db.prepare('SELECT 1 FROM friends LIMIT 1').get()) return;

  const insertFriend = db.prepare('INSERT OR IGNORE INTO friends (accountNumber, friendAccountNumber) VALUES (?, ?)');
  for (const [accountNumber, friends] of Object.entries(seedFriends)) {
    for (const friendAccountNumber of friends) insertFriend.run(accountNumber, friendAccountNumber);
  }
}

/** その人が登録しているフレンドの一覧(フリガナ順)。左側(accountNumber)が自分の行だけを探す */
export function getFriends(accountNumber) {
  return db
    .prepare(
      `SELECT users.accountNumber, users.name, users.icon
       FROM friends JOIN users ON users.accountNumber = friends.friendAccountNumber
       WHERE friends.accountNumber = ?
       ORDER BY users.kana`,
    )
    .all(accountNumber);
}

/** 銀行の一覧(プルダウン用) */
export function getBanks() {
  return db.prepare('SELECT bankCode, name FROM banks ORDER BY bankCode DESC').all();
}

/** 銀行コードと口座番号(7桁完全一致)から送金相手を1人探す(残高などは返さない) */
export function findRecipientByAccount({ bankCode, accountNumber }) {
  const row = db
    .prepare(
      `SELECT
         users.accountNumber,
         users.name,
         users.icon,
         users.bankCode,
         banks.name AS bankName,
         users.branchName,
         users.branchCode,
         users.depositType
       FROM users
       LEFT JOIN banks ON banks.bankCode = users.bankCode
       WHERE users.bankCode = ? AND users.accountNumber = ?`,
    )
    .get(bankCode, accountNumber);
  return row ?? null;
}

// 受取前の有効なリンクだけが残高を確保する。期限切れや取消の時点で利用可能残高に戻る。
const AVAILABLE_BALANCE = `
  users.balance - (
    SELECT COALESCE(SUM(amount), 0) FROM transferLinks
    WHERE fromAccountNumber = users.accountNumber
      AND cancelledAt IS NULL AND transferId IS NULL AND expiresAt > ?
  )
`;

/**
 * ユーザの一覧。預金残高と、送金リンクの確保額を除いた利用可能残高を返す。
 * 銀行コードにひもづく銀行名を bankName として付ける(銀行の表になければ null)
 */
export function getUsers() {
  return db
    .prepare(
      `SELECT users.*, banks.name AS bankName, ${AVAILABLE_BALANCE} AS availableBalance
       FROM users LEFT JOIN banks ON banks.bankCode = users.bankCode
       ORDER BY users.accountNumber`,
    )
    .all(new Date().toISOString())
    .map(user => ({ ...user, availableBalance: Math.max(0, user.availableBalance) }));
}

function getUser(accountNumber, now = new Date().toISOString()) {
  return db.prepare(`SELECT users.*, ${AVAILABLE_BALANCE} AS availableBalance FROM users WHERE accountNumber = ?`)
    .get(now, accountNumber);
}

/** 期限の状態。保存はせず、作成日時からそのつど計算する */
function getDeadline(row) {
  const createdAt = Date.parse(row.createdAt);
  const elapsed = Date.now() - createdAt;
  const isUnpaid = row.paidAt === null;
  return {
    expiresAt: new Date(createdAt + EXPIRE_AFTER).toISOString(),
    expiresInMs: Math.max(0, EXPIRE_AFTER - elapsed),
    isReminderDue: isUnpaid && elapsed >= REMIND_AFTER && elapsed < EXPIRE_AFTER,
    isExpired: isUnpaid && elapsed >= EXPIRE_AFTER,
  };
}

function formatPaymentRequestRow(row) {
  if (!row) return null;
  const payer = row.payerAccountNumber
    ? {
      accountNumber: row.payerAccountNumber,
      name: row.payerName ?? '',
      icon: row.payerIcon ?? '',
    }
    : null;
  const deadline = getDeadline(row);
  const isPaid = Boolean(row.paidAt || row.transferId !== null || row.payerAccountNumber !== null);
  const reissuedAs = row.reissuedAs ?? null;
  const isReissued = !isPaid && Boolean(reissuedAs);
  const status = isPaid ? 'paid' : isReissued ? 'reissued' : deadline.isExpired ? 'expired' : 'unpaid';
  return {
    paymentRequestId: row.paymentRequestId,
    amount: row.amount,
    message: row.message,
    requesterAccountNumber: row.requesterAccountNumber,
    requester: {
      accountNumber: row.requesterAccountNumber,
      name: row.requesterName ?? '',
      icon: row.requesterIcon ?? '',
    },
    createdAt: row.createdAt,
    payerAccountNumber: row.payerAccountNumber,
    transferId: row.transferId,
    paidAt: row.paidAt,
    payer,
    reissuedAs,
    reissuedToId: reissuedAs,
    isReissued,
    status,
    ...deadline,
  };
}

const SELECT_PAYMENT_REQUESTS = `
  SELECT
    pr.paymentRequestId,
    pr.amount,
    pr.message,
    pr.requesterAccountNumber,
    pr.createdAt,
    pr.payerAccountNumber,
    pr.transferId,
    pr.paidAt,
    pr.reissuedAs,
    requester.name AS requesterName,
    requester.icon AS requesterIcon,
    payer.name AS payerName,
    payer.icon AS payerIcon
  FROM paymentRequests pr
  LEFT JOIN users requester ON requester.accountNumber = pr.requesterAccountNumber
  LEFT JOIN users payer ON payer.accountNumber = pr.payerAccountNumber
`;

/**
 * ある人が作った請求の一覧を、新しい順で返す。
 * 再発行済みの古い請求は一覧に出さず、再発行した回数(reissueCount)だけを付ける。
 */
export function getPaymentRequests(requesterAccountNumber) {
  return db
    .prepare(
      `${SELECT_PAYMENT_REQUESTS}
       WHERE pr.requesterAccountNumber = ? AND pr.reissuedAs IS NULL
       ORDER BY pr.createdAt DESC, pr.rowid DESC`,
    )
    .all(requesterAccountNumber)
    .map((row) => ({
      ...formatPaymentRequestRow(row),
      reissueCount: getPreviousRequests(row.paymentRequestId).length,
    }));
}

/** 再発行する前の古い請求を、新しい順にたどって返す(なければ空) */
export function getPreviousRequests(paymentRequestId) {
  const findPrevious = db.prepare(`${SELECT_PAYMENT_REQUESTS} WHERE pr.reissuedAs = ?`);
  const previous = [];
  for (let row = findPrevious.get(paymentRequestId); row; row = findPrevious.get(row.paymentRequestId)) {
    previous.push(formatPaymentRequestRow(row));
  }
  return previous;
}

/** 請求 1 件の詳細を返す(なければ null) */
export function getPaymentRequest(paymentRequestId) {
  const row = db
    .prepare(
      `${SELECT_PAYMENT_REQUESTS}
       WHERE pr.paymentRequestId = ?`,
    )
    .get(paymentRequestId);
  return formatPaymentRequestRow(row);
}

/** 入力や残高の問題で送金できないときのエラー(画面にそのまま表示してよい文) */
export class TransferError extends Error { }

// 呼び出し元のトランザクションで、残高と取引履歴を一緒に更新する。
function recordTransfer({ requestId, fromAccountNumber, toAccountNumber, amount, message, createdAt }) {
  const addBalance = db.prepare('UPDATE users SET balance = balance + ? WHERE accountNumber = ?');
  addBalance.run(-amount, fromAccountNumber);
  addBalance.run(amount, toAccountNumber);
  return db.prepare(
    `INSERT INTO transfers (requestId, amount, createdAt, fromAccountNumber, toAccountNumber, message)
     VALUES (?, ?, ?, ?, ?, ?)`,
  ).run(requestId, amount, createdAt, fromAccountNumber, toAccountNumber, message).lastInsertRowid;
}

/**
 * 送金する:自分の残高を減らし、相手の残高を増やし、取引情報を残す。
 * 同じ受付番号(requestId)で 2 回目が来たら、もう送金済みなので何もしない。
 */
export function transfer({ requestId, fromAccountNumber, toAccountNumber, amount, message }) {
  return transaction(() => {
    const done = db.prepare('SELECT * FROM transfers WHERE requestId = ?').get(requestId);
    if (done) {
      const same =
        done.fromAccountNumber === fromAccountNumber &&
        done.toAccountNumber === toAccountNumber &&
        done.amount === amount;
      if (!same) throw new TransferError('送金の内容が正しくありません。');
      return;
    }

    const from = getUser(fromAccountNumber);
    const to = getUser(toAccountNumber);
    if (!from || !to) throw new TransferError('ユーザーが見つかりません。');
    if (from.accountNumber === to.accountNumber) throw new TransferError('自分には送金できません。');

    // 画面でも同じチェックをするが、画面を通らずに送られることもあるので必ずここでも調べる
    const { error } = validateAmount(String(amount), from.availableBalance);
    if (error) throw new TransferError(error);

    recordTransfer({ requestId, fromAccountNumber, toAccountNumber, amount, message, createdAt: new Date().toISOString() });
  });
}

export class TransferLinkError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

const SELECT_TRANSFER_LINKS = `
  SELECT link.*, sender.name AS senderName, recipient.name AS recipientName
  FROM transferLinks link
  JOIN users sender ON sender.accountNumber = link.fromAccountNumber
  LEFT JOIN users recipient ON recipient.accountNumber = link.toAccountNumber
`;

function requireTransferLink(transferLinkId) {
  const row = db.prepare(`${SELECT_TRANSFER_LINKS} WHERE link.transferLinkId = ?`).get(transferLinkId);
  if (!row) throw new TransferLinkError('送金リンクが見つかりません。', 404);
  return row;
}

function formatTransferLink(row, accountNumber, now) {
  const isSender = row.fromAccountNumber === accountNumber;
  const isRecipient = row.toAccountNumber === accountNumber;
  const status = row.transferId !== null ? 'received' : row.cancelledAt ? 'cancelled' :
    row.expiresAt <= now ? 'expired' : 'pending';
  const summary = { transferLinkId: row.transferLinkId, status, isSender, isRecipient };
  if (status !== 'pending' && !isSender && !isRecipient) return summary;
  return {
    ...summary,
    amount: row.amount,
    message: row.message,
    senderName: row.senderName,
    recipientName: row.recipientName,
    expiresAt: row.expiresAt,
  };
}

export function getTransferLinks(accountNumber) {
  const now = new Date().toISOString();
  return db.prepare(`${SELECT_TRANSFER_LINKS}
    WHERE link.fromAccountNumber = ? ORDER BY link.createdAt DESC, link.rowid DESC`)
    .all(accountNumber).map(row => formatTransferLink(row, accountNumber, now));
}

export function getTransferLink({ transferLinkId, accountNumber, ownerOnly = false }) {
  const row = requireTransferLink(transferLinkId);
  if (ownerOnly && row.fromAccountNumber !== accountNumber) {
    throw new TransferLinkError('自分が作成したリンクだけ確認できます。', 403);
  }
  return formatTransferLink(row, accountNumber, new Date().toISOString());
}

export function createTransferLink({ creationId, fromAccountNumber, amount, message = '' }) {
  if (typeof creationId !== 'string' || !/^[a-z0-9-]{1,100}$/.test(creationId) ||
      !Number.isSafeInteger(amount) || amount < 1) {
    throw new TransferLinkError('送金リンクの入力内容を確認してください。');
  }
  if (typeof message !== 'string' || message.trim().length > 100) {
    throw new TransferLinkError('メッセージは100文字以内で入力してください。');
  }
  const trimmedMessage = message.trim();
  return transaction(() => {
    const now = new Date().toISOString();
    const existing = db.prepare(`${SELECT_TRANSFER_LINKS}
      WHERE link.fromAccountNumber = ? AND link.creationId = ?`).get(fromAccountNumber, creationId);
    if (existing) {
      if (existing.amount !== amount || existing.message !== trimmedMessage) {
        throw new TransferLinkError('同じ受付番号で異なる内容のリンクは作成できません。', 409);
      }
      return formatTransferLink(existing, fromAccountNumber, now);
    }

    const sender = getUser(fromAccountNumber, now);
    if (!sender) throw new TransferLinkError('送金元の口座を確認できません。');
    const { error } = validateAmount(String(amount), sender.availableBalance);
    if (error) throw new TransferLinkError(error);

    const transferLinkId = randomUUID();
    const expiresAt = new Date(Date.parse(now) + TRANSFER_LINK_LIFETIME).toISOString();
    db.prepare(`INSERT INTO transferLinks
      (transferLinkId, creationId, fromAccountNumber, amount, message, createdAt, expiresAt)
      VALUES (?, ?, ?, ?, ?, ?, ?)`).run(transferLinkId, creationId, fromAccountNumber, amount, trimmedMessage, now, expiresAt);
    return formatTransferLink(requireTransferLink(transferLinkId), fromAccountNumber, now);
  });
}

function requirePendingTransferLink(link) {
  if (link.status === 'expired') throw new TransferLinkError('送金リンクの有効期限が切れています。', 410);
  if (link.status === 'cancelled') throw new TransferLinkError('この送金リンクは取り消されました。', 410);
  if (link.status === 'received') throw new TransferLinkError('この送金リンクはすでに受け取り済みです。', 409);
}

export function cancelTransferLink({ transferLinkId, accountNumber }) {
  return transaction(() => {
    const now = new Date().toISOString();
    const row = requireTransferLink(transferLinkId);
    const link = formatTransferLink(row, accountNumber, now);
    if (!link.isSender) throw new TransferLinkError('自分が作成したリンクだけ取り消せます。', 403);
    if (link.status === 'cancelled') return link;
    requirePendingTransferLink(link);
    db.prepare('UPDATE transferLinks SET cancelledAt = ? WHERE transferLinkId = ?').run(now, transferLinkId);
    return formatTransferLink({ ...row, cancelledAt: now }, accountNumber, now);
  });
}

export function receiveTransferLink({ transferLinkId, accountNumber }) {
  return transaction(() => {
    const now = new Date().toISOString();
    const row = requireTransferLink(transferLinkId);
    const link = formatTransferLink(row, accountNumber, now);
    if (link.isSender) throw new TransferLinkError('自分で作成したリンクは受け取れません。', 403);
    if (link.status === 'received' && link.isRecipient) return link;
    requirePendingTransferLink(link);

    const sender = getUser(row.fromAccountNumber, now);
    const recipient = getUser(accountNumber, now);
    if (!sender || !recipient) throw new TransferLinkError('送金に必要な口座を確認できません。');
    if (sender.availableBalance < 0) throw new TransferLinkError('送金元の残高が不足しています。', 409);
    if (!Number.isSafeInteger(recipient.balance + row.amount)) {
      throw new TransferLinkError('受取先の残高上限を超えています。');
    }

    const transferId = recordTransfer({
      requestId: randomUUID(),
      fromAccountNumber: row.fromAccountNumber,
      toAccountNumber: accountNumber,
      amount: row.amount,
      message: row.message,
      createdAt: now,
    });
    db.prepare('UPDATE transferLinks SET toAccountNumber = ?, transferId = ? WHERE transferLinkId = ?')
      .run(accountNumber, transferId, transferLinkId);
    return formatTransferLink(requireTransferLink(transferLinkId), accountNumber, now);
  });
}

// 請求IDは送金の受付番号(requestId)とは別物。
export class PaymentRequestError extends Error { }

/** 請求を作る。残高や送金履歴は更新しない。 */
export function createPaymentRequest({ amount, message = '', requesterAccountNumber }) {
  if (!Number.isSafeInteger(amount) || amount < 1) {
    throw new PaymentRequestError('1円以上の有効な金額を入力してください。');
  }
  if (typeof message !== 'string' || message.trim().length > 100) {
    throw new PaymentRequestError('メッセージは100文字以内で入力してください。');
  }
  if (typeof requesterAccountNumber !== 'string' || !requesterAccountNumber) {
    throw new PaymentRequestError('請求者を確認できません。');
  }

  return transaction(() => {
    if (!getUser(requesterAccountNumber)) {
      throw new PaymentRequestError('請求者が見つかりません。');
    }
    return getPaymentRequest(insertPaymentRequest({ amount, message: message.trim(), requesterAccountNumber }));
  });
}

function insertPaymentRequest({ amount, message, requesterAccountNumber }) {
  if (amount > MAX_AMOUNT) throw new PaymentRequestError(`1回の上限は${formatYen(MAX_AMOUNT)}です。`);
  const paymentRequestId = randomUUID();
  db.prepare(
    'INSERT INTO paymentRequests (paymentRequestId, amount, message, requesterAccountNumber, createdAt) VALUES (?, ?, ?, ?, ?)',
  ).run(paymentRequestId, amount, message, requesterAccountNumber, new Date().toISOString());
  return paymentRequestId;
}

function getOwnPaymentRequest(paymentRequestId, requesterAccountNumber) {
  const request = getPaymentRequest(paymentRequestId);
  if (!request) throw Object.assign(new PaymentRequestError('請求が見つかりません。'), { status: 404 });
  if (request.requesterAccountNumber !== requesterAccountNumber) {
    throw Object.assign(new PaymentRequestError('自分が作った請求だけ操作できます。'), { status: 403 });
  }
  return request;
}

/** 期限切れの請求を、同じ金額とメッセージの新しい請求として作り直す */
export function reissuePaymentRequest({ paymentRequestId, requesterAccountNumber }) {
  return transaction(() => {
    const request = getOwnPaymentRequest(paymentRequestId, requesterAccountNumber);
    // 2回押されても、新しい請求は1つだけにする
    if (request.reissuedAs) return getPaymentRequest(request.reissuedAs);
    if (!request.isExpired) throw new PaymentRequestError('期限切れの請求だけ再発行できます。');
    const newId = insertPaymentRequest(request);
    db.prepare('UPDATE paymentRequests SET reissuedAs = ? WHERE paymentRequestId = ?').run(newId, paymentRequestId);
    return getPaymentRequest(newId);
  });
}

// 通知の種類と、見たことを書いておく列
const NOTICE_COLUMNS = { reminder: 'reminderSeenAt', expired: 'expirySeenAt' };
const HIDDEN_COLUMNS = { reminder: 'reminderHiddenAt', expired: 'expiryHiddenAt' };

/** 非表示でない通知。既定は未確認のみ、includeSeen なら確認済みバナーも返す。72時間経過後は期限切れのみ。 */
export function getRequestNotices(requesterAccountNumber, { includeSeen = false } = {}) {
  return db
    .prepare(
      `SELECT * FROM paymentRequests
       WHERE requesterAccountNumber = ? AND paidAt IS NULL AND reissuedAs IS NULL
       ORDER BY createdAt`,
    )
    .all(requesterAccountNumber)
    .flatMap((row) => {
      const { isExpired, isReminderDue } = getDeadline(row);
      const kind = isExpired ? 'expired' : isReminderDue ? 'reminder' : null;
      if (!kind || row[HIDDEN_COLUMNS[kind]] !== null) return [];
      const seen = row[NOTICE_COLUMNS[kind]] !== null;
      if (!includeSeen && seen) return [];
      return [{ kind, paymentRequestId: row.paymentRequestId, amount: row.amount, message: row.message, seen }];
    });
}

/** 確認済みを記録する。hide のときだけ同じ種類のバナーも非表示にする。 */
export function markNoticeSeen({ paymentRequestId, requesterAccountNumber, kind, hide = false }) {
  if (!Object.hasOwn(NOTICE_COLUMNS, kind)) throw new PaymentRequestError('お知らせの種類が正しくありません。');
  transaction(() => {
    const request = getOwnPaymentRequest(paymentRequestId, requesterAccountNumber);
    // 期限・入金・再発行の状態が変わった古い通知は更新しない。
    if (request.status === 'paid' || request.isReissued ||
        !(kind === 'expired' ? request.isExpired : request.isReminderDue)) return;
    const seen = NOTICE_COLUMNS[kind];
    const hidden = HIDDEN_COLUMNS[kind];
    const now = new Date().toISOString();
    if (hide) {
      db.prepare(`UPDATE paymentRequests SET ${seen} = COALESCE(${seen}, ?), ${hidden} = COALESCE(${hidden}, ?) WHERE paymentRequestId = ?`)
        .run(now, now, paymentRequestId);
    } else {
      db.prepare(`UPDATE paymentRequests SET ${seen} = COALESCE(${seen}, ?) WHERE paymentRequestId = ?`)
        .run(now, paymentRequestId);
    }
  });
}

/** 1件の請求に対する支払い。残高・取引・請求状態を同時に更新する。 */
export function payPaymentRequest({ paymentRequestId, payerAccountNumber }) {
  if (typeof paymentRequestId !== 'string' || !paymentRequestId || paymentRequestId.length > 100 ||
    typeof payerAccountNumber !== 'string' || !payerAccountNumber) {
    throw new PaymentRequestError('支払い情報が正しくありません。');
  }
  return transaction(() => {
    const request = getPaymentRequest(paymentRequestId);
    if (!request) throw Object.assign(new PaymentRequestError('請求が見つかりません。'), { status: 404 });
    if (request.paidAt || request.transferId !== null || request.payerAccountNumber !== null) {
      // 同じ支払者からの再送は成功済みとして返す。残高は二度変更しない。
      if (request.payerAccountNumber === payerAccountNumber && request.paidAt && request.transferId !== null) return request;
      throw Object.assign(new PaymentRequestError('この請求はすでに支払い済みです。'), { status: 409 });
    }
    // 画面を開いたまま期限を過ぎることもあるので、支払う直前にも確かめる
    if (request.isExpired) throw Object.assign(new PaymentRequestError('この請求リンクは期限切れです。'), { status: 410 });
    const payer = getUser(payerAccountNumber);
    const requester = getUser(request.requesterAccountNumber);
    if (!payer || !requester) throw new PaymentRequestError('ユーザーが見つかりません。');
    if (payer.accountNumber === requester.accountNumber) throw new PaymentRequestError('自分の請求には支払えません。');
    const { error } = validateAmount(String(request.amount), payer.availableBalance);
    if (error) throw new PaymentRequestError(error);
    if (!Number.isSafeInteger(requester.balance + request.amount)) throw new PaymentRequestError('受取先の残高上限を超えています。');

    const paidAt = new Date().toISOString();
    const transferId = recordTransfer({
      requestId: randomUUID(),
      amount: request.amount,
      createdAt: paidAt,
      fromAccountNumber: payer.accountNumber,
      toAccountNumber: requester.accountNumber,
      message: request.message,
    });
    db.prepare(`UPDATE paymentRequests SET payerAccountNumber = ?, transferId = ?, paidAt = ?
      WHERE paymentRequestId = ?`).run(payer.accountNumber, transferId, paidAt, paymentRequestId);
    return getPaymentRequest(paymentRequestId);
  });
}

/** 割り勘で画面に見せてよいエラー */
export class SplitError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

/** 割り勘を作る。1人分の金額はサーバーで計算する。残高は変わらない */
export function createSplit({ name, totalAmount, peopleCount, organizerAccountNumber }) {
  const trimmedName = typeof name === 'string' ? name.trim() : '';
  if (!trimmedName || trimmedName.length > 30) throw new SplitError('割り勘の名前は1〜30文字で入力してください。');
  if (totalAmount > MAX_AMOUNT) throw new SplitError(`合計金額の上限は${formatYen(MAX_AMOUNT)}です。`);
  const result = calculateSplit(totalAmount, peopleCount);
  if (!result) throw new SplitError('合計金額と人数を確認してください。');
  if (!getUser(organizerAccountNumber)) throw new SplitError('ユーザーが見つかりません。');

  const splitId = randomUUID();
  db.prepare(
    `INSERT INTO splits (splitId, name, totalAmount, peopleCount, amountPerPerson, organizerAccountNumber, createdAt)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  ).run(splitId, trimmedName, totalAmount, peopleCount, result.amountPerPerson, organizerAccountNumber, new Date().toISOString());
  return getSplit(splitId, organizerAccountNumber);
}

/** 割り勘 1 件(なければ null)。誰が払ったかの一覧(payments)は、作った人にだけ返す */
export function getSplit(splitId, viewerAccountNumber) {
  const split = db
    .prepare(
      `SELECT splits.*, users.name AS organizerName, users.icon AS organizerIcon
       FROM splits JOIN users ON users.accountNumber = splits.organizerAccountNumber
       WHERE splits.splitId = ?`,
    )
    .get(splitId);
  if (!split) return null;
  const { organizerName, organizerIcon, ...row } = split;
  const payments = db
    .prepare(
      `SELECT splitPayments.payerAccountNumber AS accountNumber, users.name, users.icon, splitPayments.paidAt
       FROM splitPayments JOIN users ON users.accountNumber = splitPayments.payerAccountNumber
       WHERE splitPayments.splitId = ?
       ORDER BY splitPayments.transferId`,
    )
    .all(splitId);

  const { slotCount, organizerAmount } = calculateSplit(row.totalAmount, row.peopleCount);
  const expiresAtMs = Date.parse(row.createdAt) + EXPIRE_AFTER;
  const isFull = payments.length >= slotCount;
  const isExpired = !isFull && Date.now() >= expiresAtMs;
  const isOrganizer = row.organizerAccountNumber === viewerAccountNumber;
  return {
    ...row,
    slotCount,
    organizerAmount,
    organizer: { accountNumber: row.organizerAccountNumber, name: organizerName, icon: organizerIcon },
    isOrganizer,
    paidCount: payments.length,
    collectedAmount: payments.length * row.amountPerPerson,
    myPaidAt: payments.find((payment) => payment.accountNumber === viewerAccountNumber)?.paidAt ?? null,
    status: isFull ? 'full' : isExpired ? 'expired' : 'open',
    expiresAt: new Date(expiresAtMs).toISOString(),
    ...(isOrganizer ? { payments } : {}),
  };
}

/** ある人が作った割り勘の一覧(新しい順) */
export function getSplits(organizerAccountNumber) {
  return db
    .prepare('SELECT splitId FROM splits WHERE organizerAccountNumber = ? ORDER BY createdAt DESC, rowid DESC')
    .all(organizerAccountNumber)
    .map(({ splitId }) => getSplit(splitId, organizerAccountNumber));
}

/** 割り勘の1人分を払う。空き枠の確認・残高・取引・枠を埋めるのを1セットで行うので、枠より多くは払えない */
export function paySplit({ splitId, payerAccountNumber }) {
  return transaction(() => {
    const split = getSplit(splitId, payerAccountNumber);
    if (!split) throw new SplitError('割り勘が見つかりません。', 404);
    // 同じ人からの再送は、支払い済みとして返す。残高は二度変更しない
    if (split.myPaidAt) return split;
    if (split.isOrganizer) throw new SplitError('自分が作った割り勘には支払えません。');
    if (split.status === 'full') throw new SplitError('この割り勘は全員支払い済みです。', 409);
    if (split.status === 'expired') throw new SplitError('この割り勘のリンクは期限切れです。', 410);

    const payer = getUser(payerAccountNumber);
    const organizer = getUser(split.organizerAccountNumber);
    if (!payer || !organizer) throw new SplitError('ユーザーが見つかりません。');
    const { error } = validateAmount(String(split.amountPerPerson), payer.availableBalance);
    if (error) throw new SplitError(error);
    if (!Number.isSafeInteger(organizer.balance + split.amountPerPerson)) throw new SplitError('受取先の残高上限を超えています。');

    const paidAt = new Date().toISOString();
    const transferId = recordTransfer({
      requestId: randomUUID(),
      amount: split.amountPerPerson,
      createdAt: paidAt,
      fromAccountNumber: payer.accountNumber,
      toAccountNumber: organizer.accountNumber,
      message: split.name,
    });
    db.prepare('INSERT INTO splitPayments (splitId, payerAccountNumber, transferId, paidAt) VALUES (?, ?, ?, ?)')
      .run(splitId, payer.accountNumber, transferId, paidAt);
    return getSplit(splitId, payerAccountNumber);
  });
}

const SELECT_SETTLED_TRANSFERS = `
  SELECT
    t.transferId,
    t.requestId,
    t.amount,
    t.createdAt,
    t.fromAccountNumber,
    t.toAccountNumber,
    t.message,
    fromUser.name AS fromName,
    fromUser.icon AS fromIcon,
    fromUser.branchName AS fromBranchName,
    fromBank.name AS fromBankName,
    toUser.name AS toName,
    toUser.icon AS toIcon,
    toUser.branchName AS toBranchName,
    toBank.name AS toBankName,
    pr.paymentRequestId,
    pr.requesterAccountNumber,
    pr.createdAt AS requestCreatedAt,
    pr.paidAt AS requestPaidAt,
    tl.transferLinkId,
    tl.fromAccountNumber AS linkSenderAccountNumber,
    tl.createdAt AS linkCreatedAt,
    tl.expiresAt AS linkExpiresAt,
    sp.splitId,
    s.name AS splitName,
    s.organizerAccountNumber AS splitOrganizerAccountNumber
  FROM transfers t
  JOIN users fromUser ON fromUser.accountNumber = t.fromAccountNumber
  LEFT JOIN banks fromBank ON fromBank.bankCode = fromUser.bankCode
  JOIN users toUser ON toUser.accountNumber = t.toAccountNumber
  LEFT JOIN banks toBank ON toBank.bankCode = toUser.bankCode
  LEFT JOIN paymentRequests pr ON pr.transferId = t.transferId
  LEFT JOIN transferLinks tl ON tl.transferId = t.transferId
  LEFT JOIN splitPayments sp ON sp.transferId = t.transferId
  LEFT JOIN splits s ON s.splitId = sp.splitId
  WHERE t.fromAccountNumber = ? OR t.toAccountNumber = ?
`;

/** 本人のアイコンを変える。icon は画像のパス。空なら名前の1文字目を表示する */
export function updateIcon(accountNumber, icon) {
  db.prepare('UPDATE users SET icon = ? WHERE accountNumber = ?').run(icon, accountNumber);
}

/**
 * 自分に届いたお金のうち、送金ID が after より新しいもの(届いた知らせに使う)。
 * 自分で「受け取る」を押した分(送金リンク・かざして送金)は、その場で分かるので入れない。
 * after が null のときは、どこまで届いているか(latestId)だけを返す。
 */
export function getReceived(accountNumber, after) {
  const { latestId } = db
    .prepare('SELECT COALESCE(MAX(transferId), 0) AS latestId FROM transfers WHERE toAccountNumber = ?')
    .get(accountNumber);
  if (after === null) return { latestId, items: [] };
  const items = db
    .prepare(
      `SELECT t.transferId, t.amount, t.message, u.name AS fromName, s.name AS splitName,
         CASE WHEN sp.splitId IS NOT NULL THEN 'split'
              WHEN pr.paymentRequestId IS NOT NULL THEN 'request'
              ELSE 'transfer' END AS kind
       FROM transfers t
       JOIN users u ON u.accountNumber = t.fromAccountNumber
       LEFT JOIN paymentRequests pr ON pr.transferId = t.transferId
       LEFT JOIN transferLinks tl ON tl.transferId = t.transferId
       LEFT JOIN splitPayments sp ON sp.transferId = t.transferId
       LEFT JOIN splits s ON s.splitId = sp.splitId
       WHERE t.toAccountNumber = ? AND t.transferId > ?
         AND tl.transferLinkId IS NULL AND t.requestId NOT LIKE 'tap:%'
       ORDER BY t.transferId`,
    )
    .all(accountNumber, after);
  return { latestId, items };
}

/**
 * ログインしている人の取引履歴(送金・受取・URL送金・請求・割り勘)を重複なく新しい順に返す。
 */
export function getTransactionHistory(accountNumber) {
  const now = new Date().toISOString();
  const items = [];

  // 1. お金が動いた確定取引(通常送金・受取・支払済み請求・受取済みURL送金)
  const settledRows = db.prepare(SELECT_SETTLED_TRANSFERS).all(accountNumber, accountNumber);
  for (const row of settledRows) {
    const isOutgoing = row.fromAccountNumber === accountNumber;
    // 自分が幹事の割り勘に払われたお金は、下の割り勘カード(4)にまとめるのでここでは出さない
    if (!isOutgoing && row.splitId && row.splitOrganizerAccountNumber === accountNumber) continue;
    const counterparty = isOutgoing
      ? {
        accountNumber: row.toAccountNumber,
        name: row.toName ?? '',
        icon: row.toIcon ?? '',
        bankName: row.toBankName ?? null,
        branchName: row.toBranchName ?? null,
      }
      : {
        accountNumber: row.fromAccountNumber,
        name: row.fromName ?? '',
        icon: row.fromIcon ?? '',
        bankName: row.fromBankName ?? null,
        branchName: row.fromBranchName ?? null,
      };

    if (isOutgoing && row.splitId) {
      // 他の人の割り勘に自分が払った分
      items.push({
        id: `transfer:${row.transferId}`,
        category: 'split',
        source: 'split_bill',
        direction: 'out',
        amount: row.amount,
        title: row.splitName ?? '',
        message: row.message ?? '',
        status: 'completed',
        statusLabel: '支払い済み',
        statusTone: 'completed',
        isSettled: true,
        isInProgress: false,
        timestamp: row.createdAt,
        createdAt: row.createdAt,
        expiresAt: null,
        cancelledAt: null,
        reissueCount: 0,
        counterparty,
        paymentRequestId: null,
        transferLinkId: null,
        transferId: row.transferId,
        splitId: row.splitId,
        isRequester: false,
        isLinkSender: false,
        isSplitOrganizer: false,
      });
    } else if (isOutgoing) {
      const isLinkSender = Boolean(row.transferLinkId && row.linkSenderAccountNumber === accountNumber);
      const source = row.transferLinkId
        ? 'transfer_link'
        : row.paymentRequestId
          ? 'payment_request'
          : 'direct_transfer';
      items.push({
        id: `transfer:${row.transferId}`,
        category: 'transfer',
        source,
        direction: 'out',
        amount: row.amount,
        title: '',
        message: row.message ?? '',
        status: 'completed',
        statusLabel: '送金完了',
        statusTone: 'completed',
        isSettled: true,
        isInProgress: false,
        timestamp: row.createdAt,
        createdAt: isLinkSender && row.linkCreatedAt ? row.linkCreatedAt : row.createdAt,
        expiresAt: isLinkSender ? (row.linkExpiresAt ?? null) : null,
        cancelledAt: null,
        reissueCount: 0,
        counterparty,
        paymentRequestId: row.paymentRequestId ?? null,
        transferLinkId: row.transferLinkId ?? null,
        transferId: row.transferId,
        isRequester: false,
        isLinkSender,
      });
    } else {
      const isOwnRequest = Boolean(row.paymentRequestId && row.requesterAccountNumber === accountNumber);
      if (isOwnRequest) {
        items.push({
          id: `request:${row.paymentRequestId}`,
          category: 'request',
          source: 'payment_request',
          direction: 'in',
          amount: row.amount,
          title: '',
          message: row.message ?? '',
          status: 'paid',
          statusLabel: '支払い済み',
          statusTone: 'completed',
          isSettled: true,
          isInProgress: false,
          timestamp: row.requestPaidAt || row.createdAt,
          createdAt: row.requestCreatedAt || row.createdAt,
          expiresAt: null,
          cancelledAt: null,
          reissueCount: getPreviousRequests(row.paymentRequestId).length,
          counterparty,
          paymentRequestId: row.paymentRequestId,
          transferLinkId: null,
          transferId: row.transferId,
          isRequester: true,
          isLinkSender: false,
        });
      } else {
        const source = row.transferLinkId ? 'transfer_link' : 'direct_transfer';
        items.push({
          id: `transfer:${row.transferId}`,
          category: 'receive',
          source,
          direction: 'in',
          amount: row.amount,
          title: '',
          message: row.message ?? '',
          status: 'completed',
          statusLabel: '受け取り完了',
          statusTone: 'completed',
          isSettled: true,
          isInProgress: false,
          timestamp: row.createdAt,
          createdAt: row.createdAt,
          expiresAt: null,
          cancelledAt: null,
          reissueCount: 0,
          counterparty,
          paymentRequestId: row.paymentRequestId ?? null,
          transferLinkId: row.transferLinkId ?? null,
          transferId: row.transferId,
          isRequester: false,
          isLinkSender: false,
        });
      }
    }
  }

  // 2. 自分が作成した未完了・期限切れの請求(再発行済みの旧リンクと支払済みは除外)
  const openRequests = db
    .prepare(
      `SELECT paymentRequestId, amount, message, requesterAccountNumber, createdAt, paidAt
       FROM paymentRequests
       WHERE requesterAccountNumber = ?
         AND transferId IS NULL
         AND paidAt IS NULL
         AND reissuedAs IS NULL`,
    )
    .all(accountNumber);

  for (const row of openRequests) {
    const deadline = getDeadline(row);
    const status = deadline.isExpired ? 'expired' : deadline.isReminderDue ? 'reminder' : 'pending';
    const statusLabel = deadline.isExpired ? '期限切れ' : deadline.isReminderDue ? '未入金' : '未払い';
    const statusTone = deadline.isExpired ? 'inactive' : 'active';
    items.push({
      id: `request:${row.paymentRequestId}`,
      category: 'request',
      source: 'payment_request',
      direction: 'none',
      amount: row.amount,
      title: '',
      message: row.message ?? '',
      status,
      statusLabel,
      statusTone,
      isSettled: false,
      isInProgress: !deadline.isExpired,
      timestamp: row.createdAt,
      createdAt: row.createdAt,
      expiresAt: deadline.expiresAt,
      cancelledAt: null,
      reissueCount: getPreviousRequests(row.paymentRequestId).length,
      counterparty: null,
      paymentRequestId: row.paymentRequestId,
      transferLinkId: null,
      transferId: null,
      isRequester: true,
      isLinkSender: false,
    });
  }

  // 3. 自分が作成した未受取・取消済み・期限切れのURL送金リンク(受取済みは1で統合済み)
  const openTransferLinks = db
    .prepare(
      `SELECT transferLinkId, amount, message, createdAt, expiresAt, cancelledAt
       FROM transferLinks
       WHERE fromAccountNumber = ?
         AND transferId IS NULL`,
    )
    .all(accountNumber);

  for (const row of openTransferLinks) {
    const isCancelled = Boolean(row.cancelledAt);
    const isExpired = !isCancelled && row.expiresAt <= now;
    const status = isCancelled ? 'cancelled' : isExpired ? 'expired' : 'pending';
    const statusLabel = isCancelled ? '取り消し済み' : isExpired ? '期限切れ' : '受け取り待ち';
    const statusTone = status === 'pending' ? 'active' : 'inactive';
    items.push({
      id: `transfer-link:${row.transferLinkId}`,
      category: 'transfer',
      source: 'transfer_link',
      direction: 'none',
      amount: row.amount,
      title: '',
      message: row.message ?? '',
      status,
      statusLabel,
      statusTone,
      isSettled: false,
      isInProgress: status === 'pending',
      timestamp: row.createdAt,
      createdAt: row.createdAt,
      expiresAt: row.expiresAt,
      cancelledAt: row.cancelledAt ?? null,
      reissueCount: 0,
      counterparty: null,
      paymentRequestId: null,
      transferLinkId: row.transferLinkId,
      transferId: null,
      isRequester: false,
      isLinkSender: true,
    });
  }

  // 4. 自分が幹事の割り勘。払われた分はここに1件でまとめる(受取として二重に出さない)
  for (const split of getSplits(accountNumber)) {
    const isFull = split.status === 'full';
    const isExpired = split.status === 'expired';
    const hasCollected = split.paidCount > 0;
    const lastPaidAt = split.payments?.length ? split.payments[split.payments.length - 1].paidAt : null;
    const progress = `${split.paidCount}/${split.slotCount}`;
    items.push({
      id: `split:${split.splitId}`,
      category: 'split',
      source: 'split_bill',
      // 集金し終わった・期限切れでも集まった分があるときは、実際に受け取った額を + で出す
      direction: isFull || (isExpired && hasCollected) ? 'in' : 'none',
      amount: isFull || (isExpired && hasCollected) ? split.collectedAmount : split.totalAmount,
      title: split.name,
      message: `1人 ${formatYen(split.amountPerPerson)} × ${split.peopleCount}人（自分を含む）`,
      status: isFull ? 'completed' : isExpired ? 'expired' : 'pending',
      statusLabel: isFull ? '集金完了' : isExpired ? `期限切れ（${progress}）` : `集金中（${progress}）`,
      statusTone: isFull ? 'completed' : isExpired ? 'inactive' : 'active',
      isSettled: isFull || (isExpired && hasCollected),
      isInProgress: !isFull && !isExpired,
      timestamp: isFull && lastPaidAt ? lastPaidAt : split.createdAt,
      createdAt: split.createdAt,
      expiresAt: split.expiresAt,
      cancelledAt: null,
      reissueCount: 0,
      counterparty: null,
      paymentRequestId: null,
      transferLinkId: null,
      transferId: null,
      splitId: split.splitId,
      isRequester: false,
      isLinkSender: false,
      isSplitOrganizer: true,
    });
  }

  items.sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp));
  return items;
}

const version = db.prepare('PRAGMA user_version').get().user_version;
if (version === 6) {
  // 6 → 7 は項目が増えただけなので、今までの残高や請求を残したまま足す
  transaction(() => {
    db.exec(`
      ALTER TABLE paymentRequests ADD COLUMN reissuedAs TEXT REFERENCES paymentRequests(paymentRequestId);
      ALTER TABLE paymentRequests ADD COLUMN reminderSeenAt TEXT;
      ALTER TABLE paymentRequests ADD COLUMN expirySeenAt TEXT;
      PRAGMA user_version = 7;
    `);
  });
}
if (version === 6 || version === 7) {
  // 7 → 8 は通知の非表示日時だけ追加し、既存の請求・残高・通知確認履歴を残す。
  transaction(() => {
    db.exec(`
      ALTER TABLE paymentRequests ADD COLUMN reminderHiddenAt TEXT;
      ALTER TABLE paymentRequests ADD COLUMN expiryHiddenAt TEXT;
      PRAGMA user_version = 8;
    `);
  });
} else if (version !== SCHEMA_VERSION) {
  // 初めて起動したとき、またはテーブルの形が大きく変わったときに作り直す
  resetData();
}
createFriendsTable();
createSplitTables();
createTransferLinksTable();
transaction(addMissingSeedData);
