// 割り勘の支払い状況。払った人の名前と、残りの空き枠を並べる
import { deadlineFormatter } from '../store/paymentRequests.js';
import './SplitProgress.css';

export default function SplitProgress({ split }) {
  const rest = split.slotCount - split.paidCount;
  const note = split.status === 'full'
    ? '全員支払い済み・リンクは締め切りました'
    : split.status === 'expired'
      ? `期限切れ・あと${rest}人は支払えません`
      : `あと${rest}人`;

  return (
    <section className="split-progress">
      <div className="split-progress-summary" role="status">
        <strong>{split.slotCount}人中{split.paidCount}人 支払い済み</strong>
        <span className={split.status === 'expired' ? 'is-expired' : undefined}>{note}</span>
      </div>
      <progress max={split.slotCount} value={split.paidCount} aria-label="支払い済みの人数" />
      <ul>
        {split.payments.map(payment => (
          <li key={payment.accountNumber}>
            <span className="split-progress-name">{payment.name}</span>
            <span className="split-progress-paid">支払い済み {deadlineFormatter.format(new Date(payment.paidAt))}</span>
          </li>
        ))}
        {Array.from({ length: rest }, (_, index) => (
          <li key={`empty-${index}`} className="is-empty">
            <span>（空き）</span>
            <span>未払い</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
