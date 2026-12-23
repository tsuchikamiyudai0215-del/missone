// ステップ9・10: 請求情報と支払済みアカウント・有効期限(72時間)を表示するカード部品
//
// 使い方:
//   一覧表示: <RequestStatusCard request={request} onSelect={handleSelect} />
//   詳細表示: <RequestStatusCard request={request} showDetail onReissue={handleReissue} reissuing={reissuing} reissueError={reissueError} />

import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { getShareText } from '../store/paymentRequests.js';
import { formatYen } from '../utils.js';
import UserIcon from './UserIcon.jsx';
import './RequestStatusCard.css';

const EXPIRATION_MS = 72 * 60 * 60 * 1000;

const fullDateTimeFormatter = new Intl.DateTimeFormat('ja-JP', {
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
});

const compactDateTimeFormatter = new Intl.DateTimeFormat('ja-JP', {
  month: 'numeric',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

function formatDateTime(value, compact = false) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return (compact ? compactDateTimeFormatter : fullDateTimeFormatter).format(date);
}

function getExpiresAt(request) {
  if (request.expiresAt) return request.expiresAt;
  const createdMs = Date.parse(request.createdAt);
  if (!Number.isFinite(createdMs)) return null;
  return new Date(createdMs + EXPIRATION_MS).toISOString();
}

export async function copyText(text) {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // HTTP(ローカルIPなど)で Clipboard API が使えない場合は下のフォールバックを使う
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

export default function RequestStatusCard({
  request,
  onSelect,
  showDetail = false,
  onReissue,
  reissuing = false,
  reissueError = '',
}) {
  const [copyState, setCopyState] = useState('idle'); // 'idle' | 'copied' | 'error'
  const timerRef = useRef(null);

  useEffect(() => () => {
    if (timerRef.current) clearTimeout(timerRef.current);
  }, []);

  const isPaid =
    request.status === 'paid' ||
    Boolean(request.payerAccountNumber || request.paidAt);
  const reissuedToId = request.reissuedAs ?? request.reissuedToId ?? null;
  const isReissued =
    !isPaid && (request.status === 'reissued' || Boolean(reissuedToId));
  const expiresAt = getExpiresAt(request);
  const isExpired =
    !isPaid &&
    !isReissued &&
    (request.status === 'expired' ||
      Boolean(request.isExpired) ||
      (expiresAt !== null && Date.now() >= Date.parse(expiresAt)));

  const statusLabel = isPaid
    ? '支払済み'
    : isReissued
      ? '再発行済み'
      : isExpired
        ? '期限切れ'
        : request.isReminderDue ? '未入金' : '未払い';
  const badgeClass = isPaid
    ? 'request-status-card-badge request-status-card-badge-paid'
    : isExpired
      ? 'request-status-card-badge request-status-card-badge-expired'
      : 'request-status-card-badge request-status-card-badge-unpaid';

  const payer =
    request.payer ??
    (isPaid ? { accountNumber: request.payerAccountNumber, name: '', icon: '' } : null);
  const paymentUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/pay/${encodeURIComponent(request.paymentRequestId)}`
      : `/pay/${encodeURIComponent(request.paymentRequestId)}`;
  const shareText =
    typeof window !== 'undefined' && expiresAt
      ? getShareText({ ...request, expiresAt })
      : paymentUrl;

  async function handleCopyLink() {
    const ok = await copyText(shareText);
    setCopyState(ok ? 'copied' : 'error');
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setCopyState('idle'), 2000);
  }

  // 一覧表示: 横長・スリムなコンパクトカード
  if (onSelect) {
    return (
      <section className="request-status-card">
        <button
          type="button"
          className="request-status-card-row"
          onClick={() => onSelect(request)}
        >
          {isPaid && payer ? (
            <UserIcon user={payer} size="sm" />
          ) : isReissued ? (
            <span className="request-status-card-unpaid-icon" aria-hidden="true">
              再
            </span>
          ) : isExpired ? (
            <span className="request-status-card-expired-icon" aria-hidden="true">
              切
            </span>
          ) : (
            <span className="request-status-card-unpaid-icon" aria-hidden="true">
              未
            </span>
          )}

          <div className="request-status-card-main">
            <span className="request-status-card-amount-compact">
              {formatYen(request.amount)}
            </span>
            {request.message && (
              <span className="request-status-card-message-compact">{request.message}</span>
            )}
            <span className="request-status-card-sub">
              {isPaid && payer
                ? payer.name || payer.accountNumber
                : isReissued
                  ? '再発行済み'
                  : isExpired
                    ? '有効期限切れ'
                    : request.isReminderDue ? '入金未確認' : '支払い待ち'}
              {request.reissueCount > 0 && ` ・再発行${request.reissueCount}回`}
            </span>
          </div>

          <div className="request-status-card-side">
            <span className={badgeClass}>{statusLabel}</span>
            <span className="request-status-card-date-compact">
              {formatDateTime(request.createdAt, true)}
            </span>
          </div>
        </button>
      </section>
    );
  }

  // 詳細表示(/request-status/:requestId)
  return (
    <section className="request-status-card request-status-card-detail">
      <div className="request-status-card-header">
        <span className="request-status-card-amount">{formatYen(request.amount)}</span>
        <span className={badgeClass}>{statusLabel}</span>
      </div>

      {request.message ? (
        <p className="request-status-card-message">{request.message}</p>
      ) : (
        showDetail && (
          <p className="request-status-card-message request-status-card-message-empty">
            メッセージなし
          </p>
        )
      )}

      <div className="request-status-card-dates">
        <p className="request-status-card-date">請求日時: {formatDateTime(request.createdAt)}</p>
        {expiresAt && (
          <p className="request-status-card-date">
            有効期限: {formatDateTime(expiresAt)}（72時間）
          </p>
        )}
      </div>

      <div className="request-status-card-payer-area">
        <span className="request-status-card-payer-label">支払済みアカウント</span>
        {isPaid && payer ? (
          <div className="request-status-card-payer">
            <UserIcon user={payer} size="sm" />
            <div className="request-status-card-payer-info">
              <span className="request-status-card-payer-name">
                {payer.name || payer.accountNumber}
              </span>
              {showDetail && request.paidAt && (
                <span className="request-status-card-paid-at">
                  支払日時: {formatDateTime(request.paidAt)}
                </span>
              )}
            </div>
          </div>
        ) : (
          <p className="request-status-card-unpaid">
            {isReissued
              ? '再発行済みのため、このリンクでは支払われませんでした'
              : isExpired
                ? '有効期限内に支払われませんでした'
                : 'まだ支払われていません'}
          </p>
        )}
      </div>

      {showDetail && (
        <div className="request-status-card-link-area">
          <span className="request-status-card-payer-label">請求リンク</span>
          {isReissued ? (
            <>
              <p className="request-status-card-unpaid" role="status">
                この請求リンクはすでに再発行済みです（同じ請求から複数回は再発行できません）。
              </p>
              <p className="request-status-card-link-url request-status-card-link-url-expired">
                {paymentUrl}
              </p>
              {reissuedToId && (
                <Link
                  className="request-status-card-copy-button request-status-card-link-button"
                  to={`/request-status/${encodeURIComponent(reissuedToId)}`}
                >
                  再発行した請求を確認する
                </Link>
              )}
            </>
          ) : isExpired ? (
            <>
              <p className="request-status-card-expired-notice" role="status">
                この請求リンクは有効期限（72時間）が切れています。同じ内容で新しいリンクを再発行できます。
              </p>
              <p className="request-status-card-link-url request-status-card-link-url-expired">
                {paymentUrl}
              </p>
              {onReissue && (
                <button
                  type="button"
                  className="request-status-card-reissue-button"
                  disabled={reissuing}
                  onClick={onReissue}
                >
                  {reissuing ? '再発行しています…' : '同じ内容で再発行してコピー'}
                </button>
              )}
              {reissueError && (
                <p role="alert" className="request-status-card-copy-error">
                  {reissueError}
                </p>
              )}
            </>
          ) : (
            <>
              <a className="request-status-card-link-url" href={paymentUrl}>{paymentUrl}</a>
              <button
                type="button"
                className="request-status-card-copy-button"
                onClick={handleCopyLink}
              >
                {copyState === 'copied' ? 'メッセージとリンクをコピーしました！' : '請求リンクをコピー'}
              </button>
              {copyState === 'error' && (
                <p role="alert" className="request-status-card-copy-error">
                  コピーできませんでした。テキストを選択してコピーしてください。
                </p>
              )}
            </>
          )}
        </div>
      )}
    </section>
  );
}
