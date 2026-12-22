// 請求 1 件の支払い状況の画面(ステップ9) URL: /request-status/請求の番号
//
// TODO(ステップ9): 請求の内容と、支払った人のアイコンを表示する
//   ヒント: const { requestId } = useParams();
//           アイコンは UserIcon を使い回せる

import PageButton from '../components/PageButton.jsx';
import Todo from '../components/Todo.jsx';

export default function RequestStatus() {
  return (
    <main className="screen request-status">
      <h1>支払い状況</h1>
      <Todo>ステップ9:請求の内容と、支払った人</Todo>
      <PageButton to="/request-history" secondary>履歴に戻る</PageButton>
    </main>
  );
}
