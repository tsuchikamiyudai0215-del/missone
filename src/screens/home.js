// ホーム画面(ステップ1・2)
//
// TODO(ステップ1): ログイン中のユーザの次の情報を表示する
//   ① ユーザアイコン ② 口座番号 ③ ユーザ名 ④ 預金残高
//   ヒント: const user = getCurrentUser();  →  user.name, user.balance など
//           金額は formatYen(user.balance)、名前は escapeHtml(user.name) で埋め込む
//
// TODO(ステップ2): 送金宛先一覧へ移動するボタンを置く
//   ヒント: ボタンを押したら navigate('recipients')

import { getCurrentUser } from '../store.js';
import { navigate } from '../router.js';
import { formatYen, escapeHtml } from '../utils.js';

export function renderHome(app) {
  const user = getCurrentUser();

  app.innerHTML = `
    <main class="screen home">
      <h1>ホーム</h1>
      <p class="todo">ステップ1:ここにユーザ情報を表示する</p>

      <!-- ④ 預金残高 -->
      <section class="home-balance">
        <p class="home-balance-label">預金残高</p>
        <p class="home-balance-amount">${formatYen(user.balance)}</p>
      </section>

      <p class="todo">ステップ2:ここに送金ボタンを置く</p>
    </main>
  `;
}
