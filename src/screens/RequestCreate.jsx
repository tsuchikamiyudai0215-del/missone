// 請求を作る画面(ステップ7) URL: /request
//
// TODO(ステップ7): 金額とメッセージ(任意)を入力して、請求を作る
//   ヒント: 入力欄は AmountInput と MessageInput を使い回せる
//           作った後は navigate(`/request/${請求の番号}`) でリンクの画面へ移動する

import Todo from '../components/Todo.jsx';

export default function RequestCreate() {
  return (
    <main className="screen request-create">
      <h1>請求する</h1>
      <Todo>ステップ7:金額とメッセージの入力</Todo>
    </main>
  );
}
