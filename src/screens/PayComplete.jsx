// 支払い完了画面(ステップ8) URL: /pay/請求の番号/complete

import Todo from '../components/Todo.jsx';

export default function PayComplete() {
  return (
    <main className="screen pay-complete">
      <h1>支払い完了</h1>
      <Todo>ステップ8:支払いが終わったことの表示</Todo>
    </main>
  );
}
