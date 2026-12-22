// できた請求リンクの画面(ステップ7) URL: /request/請求の番号
//
// TODO(ステップ7): 請求リンクを表示して、コピーできるようにする
//   ヒント: const { requestId } = useParams();
//           リンクは `${window.location.origin}/pay/${requestId}`

import Todo from '../components/Todo.jsx';

export default function RequestLink() {
  return (
    <main className="screen request-link">
      <h1>請求リンク</h1>
      <Todo>ステップ7:リンクの表示とコピー</Todo>
    </main>
  );
}
