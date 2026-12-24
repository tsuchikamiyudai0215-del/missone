// 送金リンク。調べる・作る・取り消す・受け取る
import { randomUUID } from 'node:crypto';
import { validateAmount } from '../../src/utils.js';
import { db, transaction } from '../db.js';
import { recordTransfer } from '../transfers/data.js';
import { getUser } from '../users/data.js';

const TRANSFER_LINK_LIFETIME = 72 * 60 * 60 * 1000;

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
