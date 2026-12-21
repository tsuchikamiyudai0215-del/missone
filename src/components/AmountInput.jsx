// STEP4: 金額入力。value は文字列で、初期値は空文字。
// error は STEP5 のチェック関数から受け取る。
import './AmountInput.css';

export default function AmountInput({ value, onChange, error = '' }) {
  return (
    <section className="amount-input">
      <label htmlFor="transfer-amount">送金金額</label>
      <div className="amount-input-box">
        <input
          id="transfer-amount"
          type="number"
          inputMode="numeric"
          min="0"
          step="1"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? 'transfer-amount-error' : undefined}
        />
        <span>円</span>
      </div>
      {error && <p id="transfer-amount-error" className="amount-input-error" role="alert">{error}</p>}
    </section>
  );
}
