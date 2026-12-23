// 取引履歴の詳細・進行状況・リンク操作をすべて表示するポップアップ部品
import { useEffect, useRef, useState } from 'react';
import { apiFetch } from '../store/session.js';
import {
  cancelTransferLink,
  getTransferLink,
  getTransferReceiveUrl,
  getTransferShareText,
} from '../store/transferLinks.js';
import {
  deadlineFormatter,
  getPaymentLink,
  getShareText,
  reissuePaymentRequest,
} from '../store/paymentRequests.js';
import { getSplitLink, getSplitShareText } from '../store/splits.js';
import { formatYen } from '../utils.js';
import UserIcon from './UserIcon.jsx';
import './TransactionDetailDialog.css';

const fullDateFormatter = new Intl.DateTimeFormat('ja-JP', {
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
});

function formatFullDate(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return fullDateFormatter.format(date);
}

async function copyText(text) {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Clipboard API が使えない環境ではフォールバックを使う
    }
  }
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);
  textarea.select();
  let copied = false;
  try {
    copied = document.execCommand('copy');
  } finally {
    document.body.removeChild(textarea);
  }
  return copied;
}

function getMethodLabel(item) {
  if (item.source === 'transfer_link') {
    return item.direction === 'in' ? 'URL送金の受け取り' : 'URLで送金';
  }
  if (item.source === 'payment_request') {
    if (item.isRequester) {
      return item.direction === 'in' ? '請求リンクの受け取り' : '請求リンク';
    }
    return '請求リンクへの支払い';
  }
  if (item.source === 'split_bill') {
    return item.direction === 'out' ? '割り勘の支払い' : '割り勘';
  }
  return item.direction === 'in' ? '口座への送金の受け取り' : '口座への送金';
}

function formatSignedAmount(amount, direction) {
  const yen = formatYen(amount);
  if (direction === 'out') return `-${yen}`;
  if (direction === 'in') return `+${yen}`;
  return yen;
}

function getAmountClass(direction, statusTone) {
  if (statusTone === 'inactive' && direction === 'none') {
    return 'transaction-detail-dialog-amount transaction-detail-dialog-amount-inactive';
  }
  if (direction === 'out') {
    return 'transaction-detail-dialog-amount transaction-detail-dialog-amount-out';
  }
  return 'transaction-detail-dialog-amount transaction-detail-dialog-amount-in';
}

function getStatusBadgeClass(status, statusTone) {
  if (status === 'expired') {
    return 'transaction-detail-dialog-status transaction-detail-dialog-status-expired';
  }
  if (status === 'cancelled' || status === 'reissued') {
    return 'transaction-detail-dialog-status transaction-detail-dialog-status-cancelled';
  }
  if (status === 'reminder') {
    return 'transaction-detail-dialog-status transaction-detail-dialog-status-reminder';
  }
  if (statusTone === 'active') {
    return 'transaction-detail-dialog-status transaction-detail-dialog-status-active';
  }
  return 'transaction-detail-dialog-status transaction-detail-dialog-status-completed';
}

export default function TransactionDetailDialog({
  item,
  currentUser,
  onUpdated,
  onClose,
}) {
  const dialogRef = useRef(null);
  const copyTimerRef = useRef(null);
  const inFlightRef = useRef(false);

  // 共通のコピー通知
  const [copyMessage, setCopyMessage] = useState('');
  const [copyFailedText, setCopyFailedText] = useState('');

  // URL送金(作成者)用の状態
  const [linkDetail, setLinkDetail] = useState(null);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [linkActionError, setLinkActionError] = useState('');

  // 請求(作成者)用の状態
  const [activeRequestId, setActiveRequestId] = useState(item?.paymentRequestId ?? null);
  const [requestDetail, setRequestDetail] = useState(null);
  const [reissuing, setReissuing] = useState(false);
  const [reissueNotice, setReissueNotice] = useState('');
  const [requestActionError, setRequestActionError] = useState('');

  // 割り勘(幹事)用の状態
  const [splitDetail, setSplitDetail] = useState(null);
  const [splitLoadError, setSplitLoadError] = useState('');

  const isOwnTransferLink = Boolean(item?.isLinkSender && item?.transferLinkId);
  const isOwnRequest = Boolean(item?.isRequester && activeRequestId);
  const isOwnSplit = Boolean(item?.isSplitOrganizer && item?.splitId);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => {
      if (dialog?.open) dialog.close();
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  // URL送金リンク(受け取り待ち)の最新状態を取得
  useEffect(() => {
    if (!isOwnTransferLink || item?.status !== 'pending') return undefined;
    const controller = new AbortController();
    getTransferLink(item.transferLinkId, { signal: controller.signal })
      .then((data) => {
        if (controller.signal.aborted) return;
        setLinkDetail(data);
        if (data.status !== 'pending') {
          onUpdated?.({ refreshBalance: data.status === 'cancelled' || data.status === 'expired' });
        }
      })
      .catch(() => {});
    return () => controller.abort();
  }, [isOwnTransferLink, item?.status, item?.transferLinkId, onUpdated]);

  // 請求リンクの最新状態(再発行履歴を含む)を取得
  useEffect(() => {
    if (!isOwnRequest || !activeRequestId) return undefined;
    const controller = new AbortController();
    apiFetch(`/api/payment-requests/${encodeURIComponent(activeRequestId)}`, {
      cache: 'no-store',
      signal: controller.signal,
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((payload) => {
        if (!controller.signal.aborted && payload?.paymentRequest) {
          setRequestDetail(payload.paymentRequest);
        }
      })
      .catch(() => {});
    return () => controller.abort();
  }, [isOwnRequest, activeRequestId]);

  // 割り勘の最新支払い状況を取得(開いている間は定期更新)
  useEffect(() => {
    if (!isOwnSplit) return undefined;
    let active = true;
    const controller = new AbortController();

    async function fetchSplit() {
      try {
        const res = await apiFetch(`/api/splits/${encodeURIComponent(item.splitId)}`, {
          cache: 'no-store',
          signal: controller.signal,
        });
        const payload = await res.json().catch(() => null);
        if (!active || controller.signal.aborted) return;
        if (!res.ok || !payload?.split) {
          setSplitLoadError(payload?.error || '割り勘の支払い状況を取得できませんでした。');
          return;
        }
        setSplitDetail(payload.split);
        setSplitLoadError('');
      } catch (err) {
        if (active && err?.name !== 'AbortError') {
          setSplitLoadError('割り勘の支払い状況を取得できませんでした。');
        }
      }
    }

    fetchSplit();
    const timer = setInterval(() => {
      if (!document.hidden) fetchSplit();
    }, 4000);

    return () => {
      active = false;
      controller.abort();
      clearInterval(timer);
    };
  }, [isOwnSplit, item?.splitId]);

  if (!item) return null;

  const busy = cancelling || reissuing;

  function showCopyFeedback(ok, shareText, successLabel = 'メッセージとリンクをコピーしました。') {
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    if (ok) {
      setCopyFailedText('');
      setCopyMessage(successLabel);
      copyTimerRef.current = setTimeout(() => setCopyMessage(''), 2500);
    } else {
      setCopyMessage('自動コピーできませんでした。下の文を手動でコピーしてください。');
      setCopyFailedText(shareText);
    }
  }

  async function handleCopyTransferLink() {
    const shareTarget = linkDetail ?? {
      transferLinkId: item.transferLinkId,
      senderName: currentUser?.name || '送り主',
      amount: item.amount,
      message: item.message,
      expiresAt: item.expiresAt,
    };
    const text = getTransferShareText(shareTarget);
    const ok = await copyText(text);
    showCopyFeedback(ok, text);
  }

  async function handleCancelTransferLink() {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    setCancelling(true);
    setLinkActionError('');
    try {
      const updated = await cancelTransferLink(item.transferLinkId);
      setLinkDetail(updated);
      setConfirmCancel(false);
      onUpdated?.({ refreshBalance: true });
    } catch (err) {
      setLinkActionError(err instanceof Error ? err.message : '送金リンクの取り消しに失敗しました。');
    } finally {
      inFlightRef.current = false;
      setCancelling(false);
    }
  }

  async function handleCopyRequestLink(targetRequest) {
    setReissueNotice('');
    const text = getShareText(targetRequest);
    const ok = await copyText(text);
    showCopyFeedback(ok, text);
  }

  async function handleReissueRequest() {
    if (inFlightRef.current || !activeRequestId) return;
    inFlightRef.current = true;
    setReissuing(true);
    setRequestActionError('');
    setReissueNotice('');
    try {
      const created = await reissuePaymentRequest(
        activeRequestId,
        currentUser?.accountNumber,
      );
      const shareText = getShareText({
        ...created,
        requester: created.requester?.name ? created.requester : { name: currentUser?.name || '' },
      });
      const copied = await copyText(shareText);
      setActiveRequestId(created.paymentRequestId);
      setRequestDetail(created);
      setReissueNotice(
        copied
          ? '同じ内容で再発行し、リンクをコピーしました。'
          : '同じ内容で再発行しました。下のボタンからリンクをコピーしてください。',
      );
      if (!copied) setCopyFailedText(shareText);
      onUpdated?.({ refreshBalance: false });
    } catch (err) {
      setRequestActionError(
        err instanceof Error ? err.message : '請求リンクの再発行に失敗しました。',
      );
      try {
        const res = await apiFetch(`/api/payment-requests/${encodeURIComponent(activeRequestId)}`, {
          cache: 'no-store',
        });
        if (res.ok) {
          const payload = await res.json();
          if (payload?.paymentRequest) setRequestDetail(payload.paymentRequest);
        }
      } catch {
        // 元のエラー表示を維持
      }
    } finally {
      inFlightRef.current = false;
      setReissuing(false);
    }
  }

  async function handleCopySplitLink() {
    if (!splitDetail) return;
    const text = getSplitShareText(splitDetail);
    const ok = await copyText(text);
    showCopyFeedback(ok, text);
  }

  // 表示用の最新ステータス・金額・方向の算出
  let effectiveStatus = item.status;
  let effectiveStatusLabel = item.statusLabel;
  let effectiveStatusTone = item.statusTone;
  let effectiveDirection = item.direction;
  let effectiveAmount = item.amount;

  if (isOwnTransferLink && linkDetail) {
    if (linkDetail.status === 'cancelled') {
      effectiveStatus = 'cancelled';
      effectiveStatusLabel = '取り消し済み';
      effectiveStatusTone = 'inactive';
      effectiveDirection = 'none';
    } else if (linkDetail.status === 'expired') {
      effectiveStatus = 'expired';
      effectiveStatusLabel = '期限切れ';
      effectiveStatusTone = 'inactive';
      effectiveDirection = 'none';
    } else if (linkDetail.status === 'received') {
      effectiveStatus = 'completed';
      effectiveStatusLabel = '送金完了';
      effectiveStatusTone = 'completed';
      effectiveDirection = 'out';
    }
  }

  if (isOwnRequest && requestDetail) {
    const isPaid = requestDetail.status === 'paid' || Boolean(requestDetail.paidAt);
    const reissuedToId = requestDetail.reissuedAs ?? requestDetail.reissuedToId ?? null;
    const isReissued = !isPaid && (requestDetail.status === 'reissued' || Boolean(reissuedToId));
    const isExpired =
      !isPaid &&
      !isReissued &&
      (requestDetail.status === 'expired' || Boolean(requestDetail.isExpired));

    effectiveAmount = requestDetail.amount;
    if (isPaid) {
      effectiveStatus = 'paid';
      effectiveStatusLabel = '支払い済み';
      effectiveStatusTone = 'completed';
      effectiveDirection = 'in';
    } else if (isReissued) {
      effectiveStatus = 'reissued';
      effectiveStatusLabel = '再発行済み';
      effectiveStatusTone = 'inactive';
      effectiveDirection = 'none';
    } else if (isExpired) {
      effectiveStatus = 'expired';
      effectiveStatusLabel = '期限切れ';
      effectiveStatusTone = 'inactive';
      effectiveDirection = 'none';
    } else {
      effectiveStatus = requestDetail.isReminderDue ? 'reminder' : 'pending';
      effectiveStatusLabel = requestDetail.isReminderDue ? '未入金' : '未払い';
      effectiveStatusTone = 'active';
      effectiveDirection = 'none';
    }
  }

  if (isOwnSplit && splitDetail) {
    const isFull = splitDetail.status === 'full';
    const isExpired = splitDetail.status === 'expired';
    const hasCollected = splitDetail.paidCount > 0;
    const progress = `${splitDetail.paidCount}/${splitDetail.slotCount}`;
    effectiveDirection = isFull || (isExpired && hasCollected) ? 'in' : 'none';
    effectiveAmount =
      isFull || (isExpired && hasCollected)
        ? splitDetail.collectedAmount
        : splitDetail.totalAmount;
    effectiveStatus = isFull ? 'completed' : isExpired ? 'expired' : 'pending';
    effectiveStatusLabel = isFull
      ? '集金完了'
      : isExpired
        ? `期限切れ（${progress}）`
        : `集金中（${progress}）`;
    effectiveStatusTone = isFull ? 'completed' : isExpired ? 'inactive' : 'active';
  }

  // 取引相手の算出(請求が開いている間に支払われた場合も補完)
  const counterparty =
    item.counterparty ??
    (isOwnRequest && requestDetail?.payer ? requestDetail.payer : null);
  const counterpartyLabel = item.isRequester
    ? '支払い済みアカウント'
    : effectiveDirection === 'out'
      ? '送金先'
      : '送金元';

  // URL送金の補足・共有情報
  const transferReceiveUrl = isOwnTransferLink
    ? getTransferReceiveUrl(item.transferLinkId)
    : '';
  const transferClosedNote =
    isOwnTransferLink && effectiveStatus === 'cancelled'
      ? 'この送金リンクは取り消し済みです。送金額は利用可能残高に戻りました。'
      : isOwnTransferLink && effectiveStatus === 'expired'
        ? 'この送金リンクは有効期限（72時間）が切れています。送金額は利用可能残高に戻りました。'
        : '';

  // 請求リンクの共有・再発行情報
  const effectiveRequest = isOwnRequest
    ? (requestDetail ?? {
      paymentRequestId: activeRequestId,
      amount: item.amount,
      message: item.message,
      createdAt: item.createdAt,
      expiresAt: item.expiresAt,
      isReminderDue: item.status === 'reminder',
      requester: { name: currentUser?.name || '' },
      previousRequests: [],
    })
    : null;
  const requestPaymentUrl = isOwnRequest ? getPaymentLink(activeRequestId) : '';
  const reissuedToId =
    effectiveRequest?.reissuedAs ?? effectiveRequest?.reissuedToId ?? null;
  const previousRequests = effectiveRequest?.previousRequests ?? [];

  // 割り勘の共有情報
  const splitShareUrl = isOwnSplit ? getSplitLink(item.splitId) : '';
  const splitRest = splitDetail ? splitDetail.slotCount - splitDetail.paidCount : 0;
  const splitNote = splitDetail
    ? splitDetail.status === 'full'
      ? '全員支払い済み・リンクは締め切りました'
      : splitDetail.status === 'expired'
        ? `期限切れ・あと${splitRest}人は支払えません`
        : `あと${splitRest}人`
    : '';

  const displayCreatedAt =
    (isOwnRequest && effectiveRequest?.createdAt) || item.createdAt;
  const displayExpiresAt =
    (isOwnTransferLink && (linkDetail?.expiresAt ?? item.expiresAt)) ||
    (isOwnRequest && effectiveRequest?.expiresAt) ||
    (isOwnSplit && (splitDetail?.expiresAt ?? item.expiresAt)) ||
    null;
  const displayMessage = isOwnRequest
    ? (effectiveRequest?.message ?? item.message)
    : item.message;

  function handleBackdropClick(event) {
    if (!busy && event.target === dialogRef.current) onClose();
  }

  return (
    <dialog
      ref={dialogRef}
      className="transaction-detail-dialog"
      aria-labelledby="transaction-detail-dialog-title"
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onClose();
      }}
      onClick={handleBackdropClick}
    >
      <div className="transaction-detail-dialog-body">
        <header className="transaction-detail-dialog-header">
          <h2 id="transaction-detail-dialog-title">取引詳細</h2>
          <span className={getStatusBadgeClass(effectiveStatus, effectiveStatusTone)}>
            {effectiveStatusLabel}
          </span>
        </header>

        <div className="transaction-detail-dialog-amount-block">
          <p className={getAmountClass(effectiveDirection, effectiveStatusTone)}>
            {formatSignedAmount(effectiveAmount, effectiveDirection)}
          </p>
          {isOwnSplit && splitDetail && (
            <p className="transaction-detail-dialog-amount-sub">
              合計{formatYen(splitDetail.totalAmount)}（{splitDetail.peopleCount}人）・1人
              {formatYen(splitDetail.amountPerPerson)}
            </p>
          )}
        </div>

        {counterparty && (
          <div className="transaction-detail-dialog-party">
            <UserIcon user={counterparty} size="sm" />
            <div className="transaction-detail-dialog-party-info">
              <span className="transaction-detail-dialog-party-role">{counterpartyLabel}</span>
              <strong className="transaction-detail-dialog-party-name">
                {counterparty.name || counterparty.accountNumber}
              </strong>
              {counterparty.accountNumber && (
                <span className="transaction-detail-dialog-party-account">
                  {counterparty.bankName ? `${counterparty.bankName} ` : ''}
                  {counterparty.branchName ? `${counterparty.branchName} / ` : ''}
                  口座番号：{counterparty.accountNumber}
                </span>
              )}
            </div>
          </div>
        )}

        {isOwnRequest && !counterparty && (
          <div className="transaction-detail-dialog-section">
            <span className="transaction-detail-dialog-section-label">支払い状況</span>
            <p className="transaction-detail-dialog-muted">
              {effectiveStatus === 'reissued'
                ? '再発行済みのため、このリンクでは支払われませんでした'
                : effectiveStatus === 'expired'
                  ? '有効期限内に支払われませんでした'
                  : 'まだ支払われていません'}
            </p>
          </div>
        )}

        {transferClosedNote && (
          <p className="transaction-detail-dialog-notice" role="status">
            {transferClosedNote}
          </p>
        )}

        {/* 自分が幹事の割り勘: 集金進捗とメンバー内訳 */}
        {isOwnSplit && (
          <section className="transaction-detail-dialog-section" aria-label="割り勘の支払い状況">
            <span className="transaction-detail-dialog-section-label">支払い状況</span>
            {!splitDetail && !splitLoadError && (
              <p className="transaction-detail-dialog-muted" role="status">
                支払い状況を読み込んでいます…
              </p>
            )}
            {splitLoadError && (
              <p className="transaction-detail-dialog-error" role="alert">
                {splitLoadError}
              </p>
            )}
            {splitDetail && (
              <div className="transaction-detail-dialog-split">
                <div className="transaction-detail-dialog-split-summary" role="status">
                  <strong>
                    {splitDetail.slotCount}人中{splitDetail.paidCount}人 支払い済み
                  </strong>
                  <span
                    className={
                      splitDetail.status === 'expired'
                        ? 'transaction-detail-dialog-split-note-expired'
                        : 'transaction-detail-dialog-split-note'
                    }
                  >
                    {splitNote}
                  </span>
                </div>
                <progress
                  className="transaction-detail-dialog-progress"
                  max={splitDetail.slotCount}
                  value={splitDetail.paidCount}
                  aria-label="支払い済みの人数"
                />
                <ul className="transaction-detail-dialog-split-list">
                  {(splitDetail.payments ?? []).map((payment) => (
                    <li key={payment.accountNumber}>
                      <span className="transaction-detail-dialog-split-name">{payment.name}</span>
                      <span className="transaction-detail-dialog-split-paid">
                        支払い済み {deadlineFormatter.format(new Date(payment.paidAt))}
                      </span>
                    </li>
                  ))}
                  {Array.from({ length: splitRest }, (_, index) => (
                    <li
                      key={`empty-${index}`}
                      className="transaction-detail-dialog-split-empty"
                    >
                      <span>（空き）</span>
                      <span>未払い</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        )}

        <dl className="transaction-detail-dialog-list">
          <div>
            <dt>取引種別</dt>
            <dd>{getMethodLabel({ ...item, direction: effectiveDirection })}</dd>
          </div>
          {item.title && (
            <div>
              <dt>割り勘の名前</dt>
              <dd>{item.title}</dd>
            </div>
          )}
          {!isOwnSplit && (
            <div>
              <dt>メッセージ</dt>
              <dd>{displayMessage || 'なし'}</dd>
            </div>
          )}
          {effectiveDirection !== 'none' && !isOwnSplit ? (
            <div>
              <dt>取引日時</dt>
              <dd>{formatFullDate(requestDetail?.paidAt || item.timestamp)}</dd>
            </div>
          ) : (
            <div>
              <dt>{isOwnRequest ? '請求日時' : '作成日時'}</dt>
              <dd>{formatFullDate(displayCreatedAt)}</dd>
            </div>
          )}
          {displayExpiresAt && effectiveDirection === 'none' && (
            <div>
              <dt>有効期限</dt>
              <dd>{formatFullDate(displayExpiresAt)}</dd>
            </div>
          )}
          {(item.transferId !== null || requestDetail?.transferId != null) && (
            <div>
              <dt>取引番号</dt>
              <dd>#{requestDetail?.transferId ?? item.transferId}</dd>
            </div>
          )}
        </dl>

        {/* URL送金(受け取り待ち): リンク共有と取り消し */}
        {isOwnTransferLink && effectiveStatus === 'pending' && (
          <section className="transaction-detail-dialog-section" aria-label="送金リンクの管理">
            <span className="transaction-detail-dialog-section-label">共有用リンク</span>
            <p className="transaction-detail-dialog-muted">
              このリンクを送金相手に共有してください。最初に受け取り手続きをした1名のみ受け取れます。
            </p>
            <p className="transaction-detail-dialog-url">{transferReceiveUrl}</p>
            <button
              type="button"
              className="transaction-detail-dialog-action-primary"
              onClick={handleCopyTransferLink}
            >
              リンクをコピー
            </button>
            {copyMessage && (
              <p className="transaction-detail-dialog-feedback" role="status">
                {copyMessage}
              </p>
            )}
            {copyFailedText && (
              <textarea
                className="transaction-detail-dialog-manual-copy"
                aria-label="手動コピー用の文"
                rows={4}
                value={copyFailedText}
                readOnly
                onFocus={(event) => event.currentTarget.select()}
              />
            )}

            <div className="transaction-detail-dialog-cancel-box">
              {confirmCancel ? (
                <>
                  <p className="transaction-detail-dialog-muted">
                    取り消すと、共有済みのリンクは無効になります。送金額は利用可能残高に戻ります。
                  </p>
                  <div className="transaction-detail-dialog-inline-actions">
                    <button
                      type="button"
                      className="transaction-detail-dialog-action-danger"
                      disabled={cancelling}
                      onClick={handleCancelTransferLink}
                    >
                      {cancelling ? '取り消しています…' : 'リンクの取り消しを確定'}
                    </button>
                    <button
                      type="button"
                      className="transaction-detail-dialog-action-sub"
                      disabled={cancelling}
                      onClick={() => setConfirmCancel(false)}
                    >
                      やめる
                    </button>
                  </div>
                </>
              ) : (
                <button
                  type="button"
                  className="transaction-detail-dialog-action-secondary"
                  onClick={() => setConfirmCancel(true)}
                >
                  リンクを取り消す
                </button>
              )}
              {linkActionError && (
                <p className="transaction-detail-dialog-error" role="alert">
                  {linkActionError}
                </p>
              )}
            </div>
          </section>
        )}

        {/* 請求リンク(未払い・期限切れ・再発行済み): コピーと再発行 */}
        {isOwnRequest && effectiveStatus !== 'paid' && (
          <section className="transaction-detail-dialog-section" aria-label="請求リンクの管理">
            <span className="transaction-detail-dialog-section-label">請求リンク</span>
            {reissueNotice && (
              <p className="transaction-detail-dialog-feedback" role="status">
                {reissueNotice}
              </p>
            )}
            {effectiveStatus === 'reissued' ? (
              <>
                <p className="transaction-detail-dialog-muted" role="status">
                  この請求リンクはすでに再発行済みです（同じ請求から複数回は再発行できません）。
                </p>
                <p className="transaction-detail-dialog-url transaction-detail-dialog-url-expired">
                  {requestPaymentUrl}
                </p>
                {reissuedToId && (
                  <button
                    type="button"
                    className="transaction-detail-dialog-action-secondary"
                    onClick={() => {
                      setRequestDetail(null);
                      setActiveRequestId(reissuedToId);
                    }}
                  >
                    再発行した請求を表示する
                  </button>
                )}
              </>
            ) : effectiveStatus === 'expired' ? (
              <>
                <p className="transaction-detail-dialog-expired-note" role="status">
                  この請求リンクは有効期限（72時間）が切れています。同じ内容で新しいリンクを再発行できます。
                </p>
                <p className="transaction-detail-dialog-url transaction-detail-dialog-url-expired">
                  {requestPaymentUrl}
                </p>
                <button
                  type="button"
                  className="transaction-detail-dialog-action-primary"
                  disabled={reissuing}
                  onClick={handleReissueRequest}
                >
                  {reissuing ? '再発行しています…' : '同じ内容で再発行してコピー'}
                </button>
                {requestActionError && (
                  <p className="transaction-detail-dialog-error" role="alert">
                    {requestActionError}
                  </p>
                )}
              </>
            ) : (
              <>
                <p className="transaction-detail-dialog-url">{requestPaymentUrl}</p>
                <button
                  type="button"
                  className="transaction-detail-dialog-action-primary"
                  onClick={() => handleCopyRequestLink(effectiveRequest)}
                >
                  請求リンクをコピー
                </button>
                {copyMessage && (
                  <p className="transaction-detail-dialog-feedback" role="status">
                    {copyMessage}
                  </p>
                )}
                {copyFailedText && (
                  <textarea
                    className="transaction-detail-dialog-manual-copy"
                    aria-label="手動コピー用の文"
                    rows={4}
                    value={copyFailedText}
                    readOnly
                    onFocus={(event) => event.currentTarget.select()}
                  />
                )}
              </>
            )}
          </section>
        )}

        {/* 請求の再発行履歴(あれば表示) */}
        {isOwnRequest && previousRequests.length > 0 && (
          <section className="transaction-detail-dialog-previous">
            <h3>以前のリンク（再発行済み）</h3>
            <ul>
              {previousRequests.map((prev, index) => (
                <li key={prev.paymentRequestId}>
                  <strong>{previousRequests.length - index}回目</strong>
                  <span>
                    {deadlineFormatter.format(new Date(prev.createdAt))} 発行 →{' '}
                    {deadlineFormatter.format(new Date(prev.expiresAt))} 期限切れ
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* 割り勘(集金中): 共有リンクのコピー */}
        {isOwnSplit && splitDetail?.status === 'open' && (
          <section className="transaction-detail-dialog-section" aria-label="割り勘リンクの共有">
            <span className="transaction-detail-dialog-section-label">共有用リンク</span>
            <p className="transaction-detail-dialog-url">{splitShareUrl}</p>
            <button
              type="button"
              className="transaction-detail-dialog-action-primary"
              onClick={handleCopySplitLink}
            >
              リンクをコピー
            </button>
            {copyMessage && (
              <p className="transaction-detail-dialog-feedback" role="status">
                {copyMessage}
              </p>
            )}
            {copyFailedText && (
              <textarea
                className="transaction-detail-dialog-manual-copy"
                aria-label="手動コピー用の文"
                rows={4}
                value={copyFailedText}
                readOnly
                onFocus={(event) => event.currentTarget.select()}
              />
            )}
          </section>
        )}

        <button
          type="button"
          className="transaction-detail-dialog-close"
          disabled={busy}
          onClick={onClose}
        >
          閉じる
        </button>
      </div>
    </dialog>
  );
}
