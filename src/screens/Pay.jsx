// 請求リンクを開いた人の支払い画面(ステップ8) URL: /pay/請求の番号
//
// TODO(ステップ8): 請求の内容(請求した人・金額・メッセージ)を表示して、支払えるようにする
//   ヒント: const { requestId } = useParams();
//           金額は URL ではなく、番号を使ってサーバーから取る

import Todo from '../components/Todo.jsx';

export default function Pay() {
  return (
    <main className="screen pay">
      <h1>支払い</h1>
      <Todo>ステップ8:請求の内容と支払いボタン</Todo>
    </main>
  );
}
