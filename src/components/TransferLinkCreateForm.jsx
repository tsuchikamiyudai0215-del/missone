import UserIcon from './UserIcon.jsx';
import AmountInput from './AmountInput.jsx';
import MessageInput from './MessageInput.jsx';
import { formatYen } from '../utils.js';

export default function TransferLinkCreateForm({
  user, amount, message, availableBalance, reservedAmount, amountError, error, submitting,
  onAmountChange, onMessageChange, onSubmit,
}) {
  return (
    <form className="transfer-link-form" onSubmit={onSubmit}>
      <section className="transfer-link-sender" aria-label="送金元">
        <UserIcon user={user} size="sm" />
        <div>
          <span>送金元</span>
          <strong>{user.name}</strong>
        </div>
        <div className="transfer-link-available">
          <span>利用可能残高</span>
          <strong>{formatYen(availableBalance)}</strong>
        </div>
      </section>

      <fieldset className="transfer-link-fields" disabled={submitting}>
        <AmountInput value={amount} onChange={onAmountChange} error={amountError} />
        <MessageInput value={message} onChange={onMessageChange} />
      </fieldset>

      <p className="transfer-link-note">
        {reservedAmount === null ? '作成すると送金額が確保されます。' :
          `作成すると ${formatYen(reservedAmount)} が確保されます。`}
        リンクの有効期限は作成から72時間です。
      </p>
      {error && <p className="transfer-link-error" role="alert">{error}</p>}
      <button className="transfer-link-primary" type="submit" disabled={reservedAmount === null || submitting}>
        {submitting ? '作成中…' : '送金リンクを作成'}
      </button>
    </form>
  );
}
