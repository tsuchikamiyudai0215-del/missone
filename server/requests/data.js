// 請求。調べる・作る・再発行する・知らせる・払う
import { randomUUID } from 'node:crypto';
import { formatYen, MAX_AMOUNT, validateAmount } from '../../src/utils.js';
import { db, transaction } from '../db.js';
import { recordTransfer } from '../transfers/data.js';
import { getUser } from '../users/data.js';

// 請求リンクの期限。48時間で「まだ払われていない」と知らせ、72時間で無効にする。
// 動作確認で短くしたいときは、.env に REQUEST_HOUR_MS=1000 と書く(1時間を1秒にする)
const HOUR = Number(process.env.REQUEST_HOUR_MS) || 60 * 60 * 1000;
const REMIND_AFTER = 48 * HOUR;
export const EXPIRE_AFTER = 72 * HOUR;

/** 期限の状態。保存はせず、作成日時からそのつど計算する */
export function getDeadline(row) {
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
