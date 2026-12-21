// 送金完了画面(ステップ5)
//
// TODO(ステップ5): 送金が終わったことを表示し、ホームに戻るボタンを置く
//   ヒント: 送金額や宛先を表示したいときは、
//           navigate('complete', { to: 'u2', amount: 1000 }) のように渡すと
//           params.to, params.amount で受け取れる

import { navigate } from '../router.js';

export function renderComplete(app, params) {
  app.innerHTML = `
    <main class="screen complete">
      <h1>送金完了</h1>
      <p class="todo">ステップ5:送金完了のメッセージとホームに戻るボタンを置く</p>
    </main>
  `;
}
