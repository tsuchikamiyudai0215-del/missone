// 送金完了画面(ステップ5)
//
// TODO(ステップ5): 送金が終わったことを表示し、ホームに戻るボタンを置く
//   ヒント: 送金画面から送金額などを渡したいときは
//           navigate('/complete', { state: { to: 'u2', amount: 1000 } })
//           受け取る側で const { state } = useLocation();

import Todo from '../components/Todo.jsx';

export default function Complete() {
  return (
    <main className="screen complete">
      <h1>送金完了</h1>
      <Todo>ステップ5:送金完了のメッセージとホームに戻るボタン</Todo>
    </main>
  );
}
