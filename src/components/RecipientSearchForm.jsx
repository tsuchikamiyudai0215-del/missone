// ステップ11: 銀行選択(プルダウン)と口座番号入力による送金先検索フォーム
//
// 使い方:
//   <RecipientSearchForm
//     banks={banks}
//     bankCode={bankCode}
//     accountNumber={accountNumber}
//     onBankChange={setBankCode}
//     onAccountNumberChange={setAccountNumber}
//     onSubmit={handleSearch}
//     searching={searching}
//     error={searchError}
//   />

import './RecipientSearchForm.css';

export default function RecipientSearchForm({
  banks,
  bankCode,
  accountNumber,
  onBankChange,
  onAccountNumberChange,
  onSubmit,
  searching = false,
  error = '',
}) {
  return (
    <section className="recipient-search-form" aria-label="口座番号で検索">
      <h2 className="recipient-search-form-title">口座番号で送金先を検索</h2>
      <form className="recipient-search-form-body" onSubmit={onSubmit}>
        <label className="recipient-search-form-field">
          <span className="recipient-search-form-label">銀行を選択</span>
          <select
            className="recipient-search-form-select"
            value={bankCode}
            onChange={(event) => onBankChange(event.target.value)}
            disabled={searching || !banks || banks.length === 0}
          >
            {(!banks || banks.length === 0) && (
              <option value="">銀行を読み込んでいます…</option>
            )}
            {banks?.map((bank) => (
              <option key={bank.bankCode} value={bank.bankCode}>
                {bank.name}（銀行コード：{bank.bankCode}）
              </option>
            ))}
          </select>
        </label>

        <label className="recipient-search-form-field">
          <span className="recipient-search-form-label">口座番号（7桁）</span>
          <div className="recipient-search-form-input-row">
            <input
              type="text"
              inputMode="numeric"
              maxLength={7}
              placeholder="例：5100001"
              className="recipient-search-form-input"
              value={accountNumber}
              onChange={(event) => onAccountNumberChange(event.target.value)}
              disabled={searching}
            />
            <button
              type="submit"
              className="recipient-search-form-submit"
              disabled={searching || !bankCode || accountNumber.trim() === ''}
            >
              {searching ? '検索しています…' : '検索'}
            </button>
          </div>
        </label>

        {error && (
          <p role="alert" className="recipient-search-form-error">
            {error}
          </p>
        )}
      </form>
    </section>
  );
}
