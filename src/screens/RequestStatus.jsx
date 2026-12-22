// 請求 1 件の支払い状況の画面(ステップ9) URL: /request-status/請求の番号

import Todo from '../components/Todo.jsx';

export default function RequestStatus() {
  return (
    <main className="screen request-status">
      <h1>支払い状況</h1>
      <Todo>ステップ9:請求の内容と、支払った人</Todo>
    </main>
  );
}
