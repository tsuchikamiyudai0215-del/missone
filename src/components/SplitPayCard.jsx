// 割り勘のリンクを開いた人の支払い画面。見た目は請求の支払い画面(Pay.css)と同じにする
import { useState } from 'react';
import { deadlineFormatter } from '../store/paymentRequests.js';
import { formatYen } from '../utils.js';
import UserIcon from './UserIcon.jsx';
import '../screens/Pay.css';

export default function SplitPayCard({ split, user, error, balanceError, submitting, onPay }) {
  const [confirmOpen, setConfirmOpen] = useState(false);

  // 「はい」を押したときだけ、実際に支払う
  function handleConfirm() {
    setConfirmOpen(false);
    onPay();
  }

  return (
    <section className="pay-card">
      <div className="pay-top">
        <span className="pay-id">割り勘</span>
        <span className="pay-badge">未払い</span>
      </div>
      <header className="pay-requester">
        <div className="pay-avatar" aria-hidden="true"><UserIcon user={split.organizer} /></div>
        <p className="pay-label">請求者</p>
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
        <div className="pay-meta-row"><dt>利用可能残高</dt><dd>{formatYen(user.availableBalance)}</dd></div>
        <div className="pay-meta-row"><dt>残りの枠</dt><dd>あと{split.slotCount - split.paidCount}人</dd></div>
        <div className="pay-meta-row"><dt>有効期限</dt><dd>{deadlineFormatter.format(new Date(split.expiresAt))}</dd></div>
      </dl>
      {(error || balanceError) && <div className="pay-alert" role="alert">{error || balanceError}</div>}
      <button className="pay-btn" type="button" disabled={submitting || Boolean(balanceError)} onClick={() => setConfirmOpen(true)}>
        {submitting && <span className="pay-spinner" aria-hidden="true" />}
        {submitting ? '支払っています…' : `${formatYen(split.amountPerPerson)}を支払う`}
      </button>

      {/* 支払い確認ポップアップ(請求の支払い画面と同じ見た目) */}
      {confirmOpen && (
        <div className="pay-confirm-overlay" role="presentation" onClick={() => setConfirmOpen(false)}>
          <div className="pay-confirm-dialog" role="alertdialog" aria-modal="true"
            aria-labelledby="split-confirm-title" aria-describedby="split-confirm-description"
            onClick={event => event.stopPropagation()}>
            <h2 id="split-confirm-title">支払い確認</h2>
            <p id="split-confirm-description">本当に支払いますか？</p>
            <p className="pay-confirm-amount">{formatYen(split.amountPerPerson)}</p>
            <div className="pay-confirm-buttons">
              <button type="button" className="pay-confirm-no" onClick={() => setConfirmOpen(false)}>いいえ</button>
              <button type="button" className="pay-confirm-yes" disabled={submitting || Boolean(balanceError)} onClick={handleConfirm}>はい</button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
