// 請求を作る画面(ステップ7) URL: /request
//
// TODO(ステップ7): 金額とメッセージ(任意)を入力して、請求を作る
//   ヒント: 入力欄は AmountInput と MessageInput を使い回せる
//           サーバーに保存して番号をもらい、navigate(`/request/${請求の番号}`) で移動する
//           (今は仮の番号 test で移動している)

import PageButton from '../components/PageButton.jsx';
import Todo from '../components/Todo.jsx';

export default function RequestCreate() {
  return (
    <main className="screen request-create">
      <h1>請求する</h1>
      <Todo>ステップ7:請求する金額とメッセージの入力</Todo>
      <PageButton to="/request/test">リンクを作る</PageButton>
      <PageButton to="/" secondary>ホームに戻る</PageButton>
    </main>
  );
}
