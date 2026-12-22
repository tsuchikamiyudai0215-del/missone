// 請求リンクを開いた人の支払い画面(ステップ8) URL: /pay/請求の番号
//
// TODO(ステップ8): 請求の内容(請求した人・金額・メッセージ)を表示して、支払えるようにする
//   ヒント: 金額は URL ではなく、番号を使ってサーバーから取る
//           支払いが成功したときだけ、支払い完了画面へ移動する
//           (今は何も支払わずに移動している)

import { useParams } from 'react-router';
import PageButton from '../components/PageButton.jsx';
import Todo from '../components/Todo.jsx';

export default function Pay() {
  const { requestId } = useParams();

  return (
    <main className="screen pay">
      <h1>支払い</h1>
      <Todo>ステップ8:請求の内容の表示と、支払いの処理</Todo>
      <PageButton to={`/pay/${requestId}/complete`}>支払う</PageButton>
    </main>
  );
}
