import UserIcon from './UserIcon.jsx';
import RequestAmountInput from './RequestAmountInput.jsx';
import './RequestCreateForm.css';

export default function RequestCreateForm({
  user, amount, message, onAmountChange, onMessageChange, onSubmit, amountError, error, disabled, submitting,
}) {
  return (
    <form className="request-create-form" onSubmit={onSubmit}>
      <section className="request-create-form-user" aria-label="請求者">
        <UserIcon user={user} size="sm" />
        <div>
          <span>請求者</span>
          <strong>{user.name}</strong>
        </div>
      </section>
      <RequestAmountInput value={amount} onChange={onAmountChange} error={amountError} disabled={submitting} />
      <section className="request-create-form-message">
        <label htmlFor="request-message">メッセージ（任意）</label>
        <textarea id="request-message" rows={3} maxLength={100} value={message}
          onChange={event => onMessageChange(event.target.value)} disabled={submitting}
          placeholder="例：ランチ代" />
        <span className="request-create-form-count">{message.length}/100</span>
      </section>
      {error && <p className="request-create-form-error" role="alert">{error}</p>}
      <button className="request-create-form-submit" type="submit" disabled={disabled}>
        {submitting ? '作成しています…' : '請求リンクを作成'}
      </button>
    </form>
  );
}
