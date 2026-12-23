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
        リンクを作成すると、{reservedAmount === null ? '送金額' : formatYen(reservedAmount)}が利用可能残高から差し引かれます。
        有効期限は作成から72時間です。期限内に受け取られなかった場合は、利用可能残高に戻ります。
      </p>
      {error && <p className="transfer-link-error" role="alert">{error}</p>}
      <button className="transfer-link-primary" type="submit" disabled={reservedAmount === null || submitting}>
        {submitting ? '作成しています…' : '送金リンクを作成'}
      </button>
    </form>
  );
}
