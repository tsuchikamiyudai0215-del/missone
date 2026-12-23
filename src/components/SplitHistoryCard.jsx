// 請求履歴に出す割り勘。何人分あっても1件にまとめ、金額は今までに集まった分を出す
import { deadlineFormatter } from '../store/paymentRequests.js';
import { formatYen } from '../utils.js';
import './SplitHistoryCard.css';

export default function SplitHistoryCard({ split, onSelect }) {
  return (
    <button type="button" className="split-history-card" onClick={onSelect}>
      <span className="split-history-card-row">
        <span className="split-history-card-title"><span className="split-history-card-tag">割り勘</span>{split.name}</span>
        <strong>+{formatYen(split.collectedAmount)}</strong>
      </span>
      <span className="split-history-card-row split-history-card-sub">
        <span className={split.status === 'full' ? 'is-full' : split.status === 'expired' ? 'is-expired' : undefined}>
          {split.slotCount}人中{split.paidCount}人 支払い済み{split.status === 'expired' && '・期限切れ'}
        </span>
        <span>{deadlineFormatter.format(new Date(split.createdAt))}</span>
      </span>
    </button>
  );
}
