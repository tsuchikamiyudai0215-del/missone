// 割り勘。作る・調べる・払う
import { randomUUID } from 'node:crypto';
import { calculateSplit, formatYen, MAX_AMOUNT, validateAmount } from '../../src/utils.js';
import { db, transaction } from '../db.js';
import { EXPIRE_AFTER } from '../requests/data.js';
import { recordTransfer } from '../transfers/data.js';
import { getUser } from '../users/data.js';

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
