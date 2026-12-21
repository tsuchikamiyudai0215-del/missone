// ① ユーザアイコン(ステップ1)
//
// 使い方: <UserIcon user={currentUser} />
// ステップ3の送金宛先一覧でも使い回せるように作る。
//
// TODO(ステップ1): user.icon の画像を表示する
//   - 画像がない(user.icon が空)ときは、名前の頭文字などを表示する
//   - 見た目は UserIcon.css を作って書く(BalanceCard を参考に。色や余白は style.css の共通の変数を使う)

import Todo from './Todo.jsx';

export default function UserIcon({ user }) {
  return <Todo>① ユーザアイコン</Todo>;
}
