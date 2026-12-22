// 請求の履歴画面(ステップ9) URL: /request-history
//
// TODO(ステップ9): 自分が過去に作った請求(金額・メッセージ・日時)を一覧で表示する
//   ヒント: 1 件を押したら navigate(`/request-status/${請求の番号}`) で支払い状況へ移動する
//           (今は仮の番号 test の 1 件だけ)

import PageButton from '../components/PageButton.jsx';
import Todo from '../components/Todo.jsx';

export default function RequestHistory() {
  return (
    <main className="screen request-history">
      <h1>請求の履歴</h1>
      <Todo>ステップ9:過去の請求の一覧</Todo>
      <PageButton to="/request-status/test">支払い状況を見る</PageButton>
      <PageButton to="/" secondary>ホームに戻る</PageButton>
    </main>
  );
}
