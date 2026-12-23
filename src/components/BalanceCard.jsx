// ④ 利用可能残高(ステップ1)
//
// 受け取り待ちの送金リンクの分を引いた、今使える金額。アプリの中の残高は、すべてこの金額で表示する。
//
// 使い方: <BalanceCard user={currentUser} />
// 部品の見た目は、同じ名前の .css ファイルに書く。

import { formatYen } from '../utils.js';
import './BalanceCard.css';

export default function BalanceCard({ user }) {
  return (
    <section className="balance-card">
      <p className="balance-card-label">利用可能残高</p>
      <p className="balance-card-amount">{formatYen(user.availableBalance)}</p>
    </section>
  );
}
