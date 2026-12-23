// ② 口座番号(ステップ1)
//
// 使い方: <AccountNumber user={currentUser} />
//
import './AccountNumber.css';
// TODO(ステップ1): user.accountNumber を表示する
//   - 見た目は AccountNumber.css を作って書く(BalanceCard を参考に。色や余白は style.css の共通の変数を使う)

export default function AccountNumber({ user }) {
  // 先頭の0を残すため、口座番号は文字列のまま表示する。
  return (
    <div className="account-number">
      <div className="account-number-branch">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor"
          strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M3 9 12 4l9 5H3ZM6 12v5m6-5v5m6-5v5M3 20h18" />
        </svg>
        <span className="account-number-branch-label">銀行・支店</span>
        <span className="account-number-branch-name">{[user?.bankName, user?.branchName].filter(Boolean).join(' ') || '未登録'}</span>
      </div>
      <div className="account-number-row">
        <span>口座番号</span>
        <strong>{user?.accountNumber?.trim() || '未登録'}</strong>
      </div>
    </div>
  );
}
