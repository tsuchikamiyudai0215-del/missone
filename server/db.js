// データベース(SQLite)の読み書き
//
// データは server/data.db というファイルに保存される(Git には上がらない)。
// SQL を書くのはこのファイルだけにする。

import { DatabaseSync } from 'node:sqlite';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { validateAmount } from '../src/utils.js';
import { seedBanks, seedUsers } from './seed.js';

// テーブルの形を変えたら 1 増やす。次の起動時に、古い DB がダミーデータで作り直される
const SCHEMA_VERSION = 7;

// 請求リンクの有効期限(72時間)
export const PAYMENT_REQUEST_EXPIRATION_MS = 72 * 60 * 60 * 1000;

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
    reissuedToId           TEXT UNIQUE REFERENCES paymentRequests(paymentRequestId) -- 再発行先の請求ID(未再発行時は NULL)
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
      DROP TABLE IF EXISTS requestPayments;
      DROP TABLE IF EXISTS paymentRequests;
      DROP TABLE IF EXISTS transfers;
      DROP TABLE IF EXISTS users;
    `);
    db.exec(CREATE_TABLES);
    const insert = db.prepare(`
      INSERT INTO users
        (accountNumber, name, kana, balance, bankCode, branchName, branchCode, depositType, icon)
      VALUES
        (:accountNumber, :name, :kana, :balance, :bankCode, :branchName, :branchCode, :depositType, :icon)
    `);
    for (const user of seedUsers) insert.run(user);
    db.exec(`PRAGMA user_version = ${SCHEMA_VERSION}`);
  });
}

/** ユーザの一覧。銀行コードにひもづく銀行名を bankName として付ける(銀行の表になければ null) */
export function getUsers() {
  return db
    .prepare(
      `SELECT users.*, banks.name AS bankName
       FROM users LEFT JOIN banks ON banks.bankCode = users.bankCode
       ORDER BY users.accountNumber`,
    )
    .all();
}

function getUser(accountNumber) {
  return db.prepare('SELECT * FROM users WHERE accountNumber = ?').get(accountNumber);
}

function computeExpiresAt(createdAt) {
  const createdMs = Date.parse(createdAt);
  if (!Number.isFinite(createdMs)) return null;
  return new Date(createdMs + PAYMENT_REQUEST_EXPIRATION_MS).toISOString();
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
  const expiresAt = computeExpiresAt(row.createdAt);
  const isPaid = Boolean(row.paidAt || row.transferId !== null || row.payerAccountNumber !== null);
  const isReissued = !isPaid && Boolean(row.reissuedToId);
  const isExpired = !isPaid && expiresAt !== null && Date.now() >= Date.parse(expiresAt);
  const status = isPaid ? 'paid' : isReissued ? 'reissued' : isExpired ? 'expired' : 'unpaid';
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
    expiresAt,
    status,
    isExpired,
    isReissued,
    reissuedToId: row.reissuedToId ?? null,
    payerAccountNumber: row.payerAccountNumber,
    transferId: row.transferId,
    paidAt: row.paidAt,
    payer,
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
    pr.reissuedToId,
    requester.name AS requesterName,
    requester.icon AS requesterIcon,
    payer.name AS payerName,
    payer.icon AS payerIcon
  FROM paymentRequests pr
  LEFT JOIN users requester ON requester.accountNumber = pr.requesterAccountNumber
  LEFT JOIN users payer ON payer.accountNumber = pr.payerAccountNumber
`;

/** 請求の一覧を新しい順で返す(口座番号を指定するとその人の請求だけに絞る) */
export function getPaymentRequests(requesterAccountNumber) {
  const rows = requesterAccountNumber
    ? db
        .prepare(
          `${SELECT_PAYMENT_REQUESTS}
           WHERE pr.requesterAccountNumber = ?
           ORDER BY pr.createdAt DESC, pr.rowid DESC`,
        )
        .all(requesterAccountNumber)
    : db
        .prepare(
          `${SELECT_PAYMENT_REQUESTS}
           ORDER BY pr.createdAt DESC, pr.rowid DESC`,
        )
        .all();
  return rows.map(formatPaymentRequestRow);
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
      if (!same) throw new TransferError('送金の内容が正しくありません');
      return;
    }

    const from = getUser(fromAccountNumber);
    const to = getUser(toAccountNumber);
    if (!from || !to) throw new TransferError('ユーザが見つかりません');
    if (from.accountNumber === to.accountNumber) throw new TransferError('自分には送金できません');

    // 画面でも同じチェックをするが、画面を通らずに送られることもあるので必ずここでも調べる
    const { error } = validateAmount(String(amount), from.balance);
    if (error) throw new TransferError(error);

    const addBalance = db.prepare('UPDATE users SET balance = balance + ? WHERE accountNumber = ?');
    addBalance.run(-amount, from.accountNumber);
    addBalance.run(amount, to.accountNumber);
    db.prepare(
      `INSERT INTO transfers (requestId, amount, createdAt, fromAccountNumber, toAccountNumber, message)
       VALUES (?, ?, ?, ?, ?, ?)`,
    ).run(requestId, amount, new Date().toISOString(), from.accountNumber, to.accountNumber, message);
  });
}

// 請求IDは送金の受付番号(requestId)とは別物。
export class PaymentRequestError extends Error {}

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
    const paymentRequestId = randomUUID();
    const createdAt = new Date().toISOString();
    db.prepare(
      'INSERT INTO paymentRequests (paymentRequestId, amount, message, requesterAccountNumber, createdAt) VALUES (?, ?, ?, ?, ?)',
    ).run(paymentRequestId, amount, message.trim(), requesterAccountNumber, createdAt);
    return getPaymentRequest(paymentRequestId);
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
    if (request.isExpired) {
      throw Object.assign(new PaymentRequestError('この請求リンクは有効期限（72時間）が切れています。'), { status: 410 });
    }
    const payer = getUser(payerAccountNumber);
    const requester = getUser(request.requesterAccountNumber);
    if (!payer || !requester) throw new PaymentRequestError('ユーザーが見つかりません。');
    if (payer.accountNumber === requester.accountNumber) throw new PaymentRequestError('自分の請求には支払えません。');
    const { error } = validateAmount(String(request.amount), payer.balance);
    if (error) throw new PaymentRequestError(error);
    if (!Number.isSafeInteger(requester.balance + request.amount)) throw new PaymentRequestError('受取先の残高上限を超えています。');

    const paidAt = new Date().toISOString();
    const addBalance = db.prepare('UPDATE users SET balance = balance + ? WHERE accountNumber = ?');
    addBalance.run(-request.amount, payer.accountNumber);
    addBalance.run(request.amount, requester.accountNumber);
    const result = db.prepare(`INSERT INTO transfers
      (requestId, amount, createdAt, fromAccountNumber, toAccountNumber, message)
      VALUES (?, ?, ?, ?, ?, ?)`)
      .run(randomUUID(), request.amount, paidAt, payer.accountNumber, requester.accountNumber, request.message);
    db.prepare(`UPDATE paymentRequests SET payerAccountNumber = ?, transferId = ?, paidAt = ?
      WHERE paymentRequestId = ?`).run(payer.accountNumber, result.lastInsertRowid, paidAt, paymentRequestId);
    return getPaymentRequest(paymentRequestId);
  });
}

/** 期限切れの請求を同じ内容で 1 回だけ再発行する(同じ請求から複数回は再発行できない) */
export function reissuePaymentRequest({ paymentRequestId, requesterAccountNumber }) {
  if (typeof paymentRequestId !== 'string' || !paymentRequestId || paymentRequestId.length > 100) {
    throw new PaymentRequestError('請求IDが正しくありません。');
  }
  return transaction(() => {
    const original = getPaymentRequest(paymentRequestId);
    if (!original) {
      throw Object.assign(new PaymentRequestError('請求が見つかりません。'), { status: 404 });
    }
    if (
      typeof requesterAccountNumber === 'string' &&
      requesterAccountNumber !== '' &&
      original.requesterAccountNumber !== requesterAccountNumber
    ) {
      throw Object.assign(new PaymentRequestError('この請求を再発行する権限がありません。'), { status: 403 });
    }
    if (original.paidAt || original.transferId !== null || original.payerAccountNumber !== null) {
      throw Object.assign(new PaymentRequestError('支払い済みの請求は再発行できません。'), { status: 409 });
    }
    if (original.reissuedToId) {
      throw Object.assign(new PaymentRequestError('この請求はすでに再発行済みです。'), { status: 409 });
    }
    if (!original.isExpired) {
      throw Object.assign(new PaymentRequestError('有効期限内の請求は再発行できません。'), { status: 400 });
    }
    if (!getUser(original.requesterAccountNumber)) {
      throw new PaymentRequestError('請求者が見つかりません。');
    }

    const newPaymentRequestId = randomUUID();
    const createdAt = new Date().toISOString();
    db.prepare(
      'INSERT INTO paymentRequests (paymentRequestId, amount, message, requesterAccountNumber, createdAt) VALUES (?, ?, ?, ?, ?)',
    ).run(newPaymentRequestId, original.amount, original.message, original.requesterAccountNumber, createdAt);

    const updated = db
      .prepare(
        'UPDATE paymentRequests SET reissuedToId = ? WHERE paymentRequestId = ? AND reissuedToId IS NULL',
      )
      .run(newPaymentRequestId, original.paymentRequestId);
    if (updated.changes !== 1) {
      throw Object.assign(new PaymentRequestError('この請求はすでに再発行済みです。'), { status: 409 });
    }

    return getPaymentRequest(newPaymentRequestId);
  });
}

// 初めて起動したとき、またはテーブルの形が変わったときに作り直す
if (db.prepare('PRAGMA user_version').get().user_version !== SCHEMA_VERSION) resetData();
