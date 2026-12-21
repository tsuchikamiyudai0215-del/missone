// 送金宛先一覧画面(ステップ3・4)
//
// TODO(ステップ3): 送金できる相手の一覧を表示する
//   ① 氏名 ② アイコン
//   ※ 自分自身は一覧に出さない
//   ヒント: getAllUsers() で全員、getCurrentUser().id で自分の ID が取れる
//
// TODO(ステップ4): 一覧の 1 人を押したら送金画面へ移動する
//   ヒント: navigate('transfer', { to: user.id })

import { getAllUsers, getCurrentUser } from '../store.js';
import { navigate } from '../router.js';
import { escapeHtml } from '../utils.js';

export function renderRecipients(app) {
  app.innerHTML = `
    <main class="screen recipients">
      <h1>送金先を選ぶ</h1>
      <p class="todo">ステップ3:ここに送金できる相手の一覧を表示する</p>
    </main>
  `;
}
