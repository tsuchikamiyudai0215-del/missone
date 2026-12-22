// ステップ9: 請求情報と支払済みアカウントを表示するカード部品
//
// 使い方:
//   一覧表示: <RequestStatusCard request={request} onSelect={handleSelect} />
//   詳細表示: <RequestStatusCard request={request} showDetail />

import { formatYen } from '../utils.js';
import UserIcon from './UserIcon.jsx';
import './RequestStatusCard.css';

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

export default function RequestStatusCard({ request, onSelect, showDetail = false }) {
  const isPaid = Boolean(request.payerAccountNumber);
  const payer =
    request.payer ??
    (isPaid ? { accountNumber: request.payerAccountNumber, name: '', icon: '' } : null);
  const badgeClass = isPaid
    ? 'request-status-card-badge request-status-card-badge-paid'
    : 'request-status-card-badge request-status-card-badge-unpaid';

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
              {isPaid && payer ? payer.name || payer.accountNumber : '支払い待ち'}
            </span>
          </div>

          <div className="request-status-card-side">
            <span className={badgeClass}>{isPaid ? '支払済み' : '未払い'}</span>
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
        <span className={badgeClass}>{isPaid ? '支払済み' : '未払い'}</span>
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

      <p className="request-status-card-date">請求日時: {formatDateTime(request.createdAt)}</p>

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
          <p className="request-status-card-unpaid">まだ支払われていません</p>
        )}
      </div>
    </section>
  );
}
