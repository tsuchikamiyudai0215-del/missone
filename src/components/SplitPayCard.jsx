// 割り勘のリンクを開いた人の支払い画面。見た目は請求の支払い画面(Pay.css)と同じにする
import { deadlineFormatter } from '../store/paymentRequests.js';
import { formatYen } from '../utils.js';
import UserIcon from './UserIcon.jsx';
import '../screens/Pay.css';

export default function SplitPayCard({ split, user, error, balanceError, submitting, onPay }) {
  return (
    <section className="pay-card">
      <div className="pay-top">
        <span className="pay-id">割り勘</span>
        <span className="pay-badge">未払い</span>
      </div>
      <header className="pay-requester">
        <div className="pay-avatar" aria-hidden="true"><UserIcon user={split.organizer} /></div>
        <p className="pay-label">請求元</p>
        <h1 className="pay-name">{split.organizer.name}</h1>
      </header>
      <div className="pay-amount-box">
        <p className="pay-amount-label">1人分の金額</p>
        <p className="pay-amount">{formatYen(split.amountPerPerson)}</p>
      </div>
      <div className="pay-message-box">
        <p className="pay-message-title">内容</p>
        <p className="pay-message">{split.name}（合計{formatYen(split.totalAmount)}を{split.peopleCount}人で割り勘）</p>
      </div>
      <dl className="pay-meta">
        <div className="pay-meta-row"><dt>支払元</dt><dd>{user.name}</dd></div>
        <div className="pay-meta-row"><dt>現在の残高</dt><dd>{formatYen(user.availableBalance ?? user.balance)}</dd></div>
        <div className="pay-meta-row"><dt>残りの枠</dt><dd>あと{split.slotCount - split.paidCount}人</dd></div>
        <div className="pay-meta-row"><dt>有効期限</dt><dd>{deadlineFormatter.format(new Date(split.expiresAt))}</dd></div>
      </dl>
      {(error || balanceError) && <div className="pay-alert" role="alert">{error || balanceError}</div>}
      <button className="pay-btn" type="button" disabled={submitting || Boolean(balanceError)} onClick={onPay}>
        {submitting && <span className="pay-spinner" aria-hidden="true" />}
        {submitting ? '支払い中…' : `${formatYen(split.amountPerPerson)} を支払う`}
      </button>
    </section>
  );
}
