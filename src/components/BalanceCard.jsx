// ④ 預金残高(ステップ1)
//
// 使い方: <BalanceCard user={currentUser} />
// 部品の見た目は、同じ名前の .css ファイルに書く。

import { formatYen } from '../utils.js';
import './BalanceCard.css';

export default function BalanceCard({ user }) {
  return (
    <section className="balance-card">
      <p className="balance-card-label">預金残高</p>
      <p className="balance-card-amount">{formatYen(user.balance)}</p>
    </section>
  );
}
