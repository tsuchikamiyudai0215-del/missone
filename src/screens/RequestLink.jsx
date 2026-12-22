// できた請求リンクの画面(ステップ7) URL: /request/請求の番号
//
// TODO(ステップ7): リンクをコピーするボタンを付け、見た目を整える

import { useParams } from 'react-router';
import PageButton from '../components/PageButton.jsx';
import Todo from '../components/Todo.jsx';

export default function RequestLink() {
  const { requestId } = useParams();
  const url = `${window.location.origin}/pay/${requestId}`;

  return (
    <main className="screen request-link">
      <h1>請求リンク</h1>
      <p><a href={url}>{url}</a></p>
      <Todo>ステップ7:リンクをコピーするボタン</Todo>
      <PageButton to="/" secondary>ホームに戻る</PageButton>
    </main>
  );
}
