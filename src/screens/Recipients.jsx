// 送金宛先一覧画面(ステップ3・4)
//
// TODO(ステップ3): 送金できる相手の一覧を表示する
//   ① 氏名 ② アイコン(UserIcon を使い回せる)
//   ※ 自分自身は一覧に出さない
//   ヒント: const { users, currentUser } = useUsers();
//           users.filter((user) => user.id !== currentUser.id).map(...)
//
// TODO(ステップ4): 一覧の 1 人を押したら送金画面へ移動する
//   ヒント: navigate(`/transfer/${user.id}`)

import Todo from '../components/Todo.jsx';

export default function Recipients() {
  return (
    <main className="screen recipients">
      <h1>送金先を選ぶ</h1>
      <Todo>ステップ3:送金できる相手の一覧</Todo>
    </main>
  );
}
