// 人・残高・フレンド・銀行を調べる。アイコンを変える
import { db } from '../db.js';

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

export function getUser(accountNumber, now = new Date().toISOString()) {
  return db.prepare(`SELECT users.*, ${AVAILABLE_BALANCE} AS availableBalance FROM users WHERE accountNumber = ?`)
    .get(now, accountNumber);
}

/** 本人のアイコンを変える。icon は画像のパス。空なら名前の1文字目を表示する */
export function updateIcon(accountNumber, icon) {
  db.prepare('UPDATE users SET icon = ? WHERE accountNumber = ?').run(icon, accountNumber);
}
