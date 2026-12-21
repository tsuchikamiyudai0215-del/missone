// 送金画面(ステップ4・5・6)
//
// params.to に宛先のユーザ ID が入っている(例: #/transfer?to=u2)
//
// TODO(ステップ4): 次を表示する
//   ① 宛先のアイコン・氏名 ② 送金できる上限(= 自分の残高)
//   ③ 金額の入力ボックス(下限 0、最初は空)
//   ④ 送金ボタン(③が空のときは押せないようにする)
//
// TODO(ステップ5):
//   - 残高より大きい金額ならエラーメッセージを出す。そうでなければボタンを押せるようにする
//   - ボタンを押したら、自分の残高から引き、相手の残高に足して、完了画面へ移動する
//     (残高を変える処理は store.js に関数として追加する)
//
// TODO(ステップ6): 任意でメッセージを添えられるようにする

import { getUserById, getCurrentUser } from '../store.js';
import { navigate } from '../router.js';
import { formatYen, escapeHtml } from '../utils.js';

export function renderTransfer(app, params) {
  app.innerHTML = `
    <main class="screen transfer">
      <h1>送金</h1>
      <p class="todo">ステップ4:宛先(ID: ${escapeHtml(params.to ?? '未指定')})と金額の入力欄を表示する</p>
    </main>
  `;
}
