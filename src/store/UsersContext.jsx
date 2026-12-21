// アプリのデータ置き場(ストア)
//
// どの部品からでも、useUsers() でユーザのデータを読める。
//   const { currentUser, users, getUserById } = useUsers();
//
// データを state(状態)として持っているので、残高などを変えると、
// それを表示している部品が自動で書き直される。
//
// 画面から data/users.js を直接 import せず、必ず useUsers() を使う。
// そうしておくと、ステップ9で DB に切り替えるときに、このファイルだけを直せば済む。
//
// ⚠️ 全員が使う共通ファイル。関数を足すのは OK、
//    既存の関数の名前や動きを変えるときは先にチームに伝える。

import { createContext, useContext, useState } from 'react';
import { users as initialUsers, CURRENT_USER_ID } from '../data/users.js';

const UsersContext = createContext(null);

export function UsersProvider({ children }) {
  const [users, setUsers] = useState(initialUsers);
  const [currentUserId] = useState(CURRENT_USER_ID);

  const getUserById = (id) => users.find((user) => user.id === id);
  const currentUser = getUserById(currentUserId);

  // TODO(ステップ5): 送金処理の関数をここに追加する
  //   例: const transfer = (toUserId, amount) => {
  //         setUsers((prev) => prev.map((user) => ...));
  //       };
  //   追加したら、下の value にも transfer を足す

  const value = { users, currentUser, getUserById };

  return <UsersContext.Provider value={value}>{children}</UsersContext.Provider>;
}

/** どの部品からでもユーザのデータを使えるようにする */
export function useUsers() {
  const context = useContext(UsersContext);
  if (!context) {
    throw new Error('useUsers は UsersProvider の中で使ってください');
  }
  return context;
}
