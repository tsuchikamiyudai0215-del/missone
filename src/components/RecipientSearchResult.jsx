// ステップ11: 口座検索の結果を表形式で表示し、送金先を選択する部品
//
// 使い方:
//   <RecipientSearchResult
//     searched={searched}
//     recipient={searchResult}
//     onSelect={handleSelect}
//   />

import UserIcon from './UserIcon.jsx';
import './RecipientSearchResult.css';

export default function RecipientSearchResult({ searched, recipient, onSelect }) {
  if (!searched) return null;

  return (
    <section className="recipient-search-result" aria-label="検索結果">
      <h2 className="recipient-search-result-title">検索結果</h2>

      {!recipient ? (
        <p role="status" className="recipient-search-result-empty">
          該当する口座が見つかりませんでした。銀行と口座番号を確認してください。
        </p>
      ) : (
        <div className="recipient-search-result-wrapper">
          <table className="recipient-search-result-table">
            <thead>
              <tr>
                <th scope="col">送金先</th>
                <th scope="col">銀行・支店</th>
                <th scope="col">口座番号</th>
                <th scope="col">操作</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>
                  <div className="recipient-search-result-user">
                    <UserIcon user={recipient} size="sm" />
                    <span className="recipient-search-result-name">{recipient.name}</span>
                  </div>
                </td>
                <td>
                  <span className="recipient-search-result-bank">
                    {recipient.bankName || recipient.bankCode}
                  </span>
                  <span className="recipient-search-result-branch">
                    {recipient.branchName}（{recipient.depositType}）
                  </span>
                </td>
                <td className="recipient-search-result-account">
                  {recipient.accountNumber}
                </td>
                <td className="recipient-search-result-action">
                  <button
                    type="button"
                    className="recipient-search-result-select"
                    onClick={() => onSelect(recipient)}
                  >
                    選択
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
