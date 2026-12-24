// 取引履歴 1 行分のカード部品
// 左から [種別] [金額(-/+)] [中央(割り勘のタイトルのみ)] [右上ステータス / 右下日時] を並べる
import { formatYen } from '../utils.js';
import './TransactionHistoryCard.css';

const CATEGORY_LABELS = {
  transfer: '送金',
  receive: '受け取り',
  request: '請求',
  split: '割り勘',
};

const compactDateFormatter = new Intl.DateTimeFormat('ja-JP', {
  month: 'numeric',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

function formatCompactDate(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return compactDateFormatter.format(date);
}

function formatSignedAmount(item) {
  const yen = formatYen(item.amount);
  if (item.direction === 'out') return `-${yen}`;
  if (item.direction === 'in') return `+${yen}`;
  return yen;
}

function getAmountClass(item) {
  if (item.statusTone === 'inactive' && item.direction === 'none') {
    return 'transaction-history-card-amount transaction-history-card-amount-inactive';
  }
  if (item.direction === 'out') {
    return 'transaction-history-card-amount transaction-history-card-amount-out';
  }
  return 'transaction-history-card-amount transaction-history-card-amount-in';
}

function getStatusClass(item) {
  if (item.status === 'expired') {
    return 'transaction-history-card-status transaction-history-card-status-expired';
  }
  if (item.status === 'cancelled') {
    return 'transaction-history-card-status transaction-history-card-status-cancelled';
  }
  if (item.status === 'reminder') {
    return 'transaction-history-card-status transaction-history-card-status-reminder';
  }
  if (item.statusTone === 'active') {
    return 'transaction-history-card-status transaction-history-card-status-active';
  }
  return 'transaction-history-card-status transaction-history-card-status-completed';
}

export default function TransactionHistoryCard({ item, onSelect }) {
  const isInactive = item.statusTone === 'inactive';
  const categoryLabel = CATEGORY_LABELS[item.category] ?? '取引';
  const splitTitle = item.category === 'split' && item.title ? item.title : '';

  return (
    <section
      className={
        isInactive
          ? 'transaction-history-card transaction-history-card-inactive'
          : 'transaction-history-card'
      }
    >
      <button
        type="button"
        className="transaction-history-card-button"
        onClick={() => onSelect(item)}
      >
        <span className="transaction-history-card-type">{categoryLabel}</span>
        <span className={getAmountClass(item)}>{formatSignedAmount(item)}</span>
        <span className="transaction-history-card-title">{splitTitle}</span>
        <span className="transaction-history-card-side">
          <span className={getStatusClass(item)}>{item.statusLabel}</span>
          <span className="transaction-history-card-date">
            {formatCompactDate(item.timestamp)}
          </span>
        </span>
      </button>
    </section>
  );
}
