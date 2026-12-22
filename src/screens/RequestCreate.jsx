// 請求を作る画面(ステップ7) URL: /request

import Todo from '../components/Todo.jsx';

export default function RequestCreate() {
  return (
    <main className="screen request-create">
      <h1>請求する</h1>
      <Todo>ステップ7:金額とメッセージの入力</Todo>
    </main>
  );
}
