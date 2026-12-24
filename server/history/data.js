// 取引履歴と、お金が届いた知らせ
import { formatYen } from '../../src/utils.js';
import { db } from '../db.js';
import { getDeadline, getPreviousRequests } from '../requests/data.js';
import { getSplits } from '../splits/data.js';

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
