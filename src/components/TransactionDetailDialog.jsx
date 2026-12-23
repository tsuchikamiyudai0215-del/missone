// 送金・受取履歴の詳細ログを表示するダイアログ部品
import { useEffect, useRef } from 'react';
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

function getMethodLabel(item) {
  if (item.source === 'transfer_link') {
    return item.direction === 'in' ? 'URL送金の受け取り' : 'URLで送金';
  }
  if (item.source === 'payment_request') {
    return item.direction === 'out' ? '請求リンクへの支払い' : '請求リンクの受け取り';
  }
  if (item.source === 'split_bill') {
    return item.direction === 'out' ? '割り勘の支払い' : '割り勘';
  }
  return item.direction === 'in' ? '口座への送金の受け取り' : '口座への送金';
}

function formatSignedAmount(item) {
  const yen = formatYen(item.amount);
  if (item.direction === 'out') return `-${yen}`;
  if (item.direction === 'in') return `+${yen}`;
  return yen;
}

export default function TransactionDetailDialog({ item, onClose }) {
  const dialogRef = useRef(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => {
      if (dialog?.open) dialog.close();
    };
  }, []);

  if (!item) return null;

  const counterpartyLabel = item.direction === 'out' ? '送金先' : '送金元';
  const counterparty = item.counterparty;

  function handleBackdropClick(event) {
    if (event.target === dialogRef.current) onClose();
  }

  return (
    <dialog
      ref={dialogRef}
      className="transaction-detail-dialog"
      aria-labelledby="transaction-detail-dialog-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={handleBackdropClick}
    >
      <div className="transaction-detail-dialog-body">
        <header className="transaction-detail-dialog-header">
          <h2 id="transaction-detail-dialog-title">取引詳細</h2>
          <span className="transaction-detail-dialog-status">{item.statusLabel}</span>
        </header>

        <p className="transaction-detail-dialog-amount">{formatSignedAmount(item)}</p>

        {counterparty && (
          <div className="transaction-detail-dialog-party">
            <UserIcon user={counterparty} size="sm" />
            <div className="transaction-detail-dialog-party-info">
              <span className="transaction-detail-dialog-party-role">{counterpartyLabel}</span>
              <strong className="transaction-detail-dialog-party-name">
                {counterparty.name || counterparty.accountNumber}
              </strong>
              <span className="transaction-detail-dialog-party-account">
                {counterparty.bankName ? `${counterparty.bankName} ` : ''}
                {counterparty.branchName ? `${counterparty.branchName} / ` : ''}
                口座番号：{counterparty.accountNumber}
              </span>
            </div>
          </div>
        )}

        <dl className="transaction-detail-dialog-list">
          <div>
            <dt>取引種別</dt>
            <dd>{getMethodLabel(item)}</dd>
          </div>
          {item.title && (
            <div>
              <dt>割り勘の名前</dt>
              <dd>{item.title}</dd>
            </div>
          )}
          <div>
            <dt>メッセージ</dt>
            <dd>{item.message || 'なし'}</dd>
          </div>
          <div>
            <dt>取引日時</dt>
            <dd>{formatFullDate(item.timestamp)}</dd>
          </div>
          {item.transferId !== null && (
            <div>
              <dt>取引番号</dt>
              <dd>#{item.transferId}</dd>
            </div>
          )}
        </dl>

        <button
          type="button"
          className="transaction-detail-dialog-close"
          autoFocus
          onClick={onClose}
        >
          閉じる
        </button>
      </div>
    </dialog>
  );
}
