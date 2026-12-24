// お金を動かす。残高を変えるのは、このファイルの recordTransfer だけ
import { validateAmount } from '../../src/utils.js';
import { db, transaction } from '../db.js';
import { getUser } from '../users/data.js';

/** 入力や残高の問題で送金できないときのエラー(画面にそのまま表示してよい文) */
export class TransferError extends Error { }

// 呼び出し元のトランザクションで、残高と取引履歴を一緒に更新する。
export function recordTransfer({ requestId, fromAccountNumber, toAccountNumber, amount, message, createdAt }) {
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
