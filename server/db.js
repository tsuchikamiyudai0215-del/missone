// データベース(SQLite)を開き、表と最初のデータを用意する。どの機能からも使う
//
// データは server/data.db というファイルに保存される(Git には上がらない)。
// 送金・請求などの読み書き(SQL)は、機能ごとのフォルダーの data.js に書く。

import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { seedBanks, seedFriends, seedUsers } from './seed.js';

// テーブルの形を変えたら 1 増やす。次の起動時に、古い DB がダミーデータで作り直される
const SCHEMA_VERSION = 8;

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

// ほかのファイルからも同じ DB を使えるようにする
export { db };

/** 途中で失敗したら全部なかったことにする(片方の残高だけ変わるのを防ぐ) */
export function transaction(work) {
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
