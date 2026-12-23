// 割り勘の入力欄。1人分の計算結果(result)は画面から受け取る
import RequestAmountInput from './RequestAmountInput.jsx';
import { formatYen, SPLIT_MAX_PEOPLE, SPLIT_MIN_PEOPLE } from '../utils.js';
import './SplitCreateForm.css';

export default function SplitCreateForm({
  name, amount, people, result, amountError, inputError, error, disabled, submitting,
  onNameChange, onAmountChange, onPeopleChange, onSubmit,
}) {
  return (
    <form className="split-create-form" onSubmit={onSubmit}>
      <section className="split-create-form-field">
        <label htmlFor="split-name">割り勘の名前</label>
        <input id="split-name" type="text" maxLength={30} autoComplete="off" placeholder="例：忘年会"
          value={name} disabled={submitting} onChange={event => onNameChange(event.target.value)} />
      </section>
      <RequestAmountInput label="合計金額" value={amount} onChange={onAmountChange} error={amountError} disabled={submitting} />
      {/* 金額の欄(RequestAmountInput)と同じ見た目にする */}
      <section className="request-amount-input">
        <label htmlFor="split-people">人数（自分を含む）</label>
        <div className="request-amount-input-box">
          <input id="split-people" type="number" inputMode="numeric" min={SPLIT_MIN_PEOPLE} max={SPLIT_MAX_PEOPLE} step="1"
            value={people} disabled={submitting} onChange={event => onPeopleChange(event.target.value)} />
          <span>人</span>
        </div>
      </section>
      {result && (
        <section className="split-create-form-result" aria-live="polite">
          <span>1人分</span>
          <strong>{formatYen(result.amountPerPerson)}</strong>
          <span>自分を除く{result.slotCount}人分の枠を作ります</span>
          {result.organizerAmount !== result.amountPerPerson && (
            <span>割り切れない分は自分が持ちます（自分は{formatYen(result.organizerAmount)}）</span>
          )}
        </section>
      )}
      {(inputError || error) && <p className="split-create-form-error" role="alert">{inputError || error}</p>}
      <button className="split-create-form-submit" type="submit" disabled={disabled}>
        {submitting ? '作成しています…' : '割り勘リンクを作成'}
      </button>
    </form>
  );
}
