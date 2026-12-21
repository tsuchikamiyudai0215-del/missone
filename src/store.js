// アプリのデータ置き場(ストア)
//
// 画面からユーザのデータを読むときは、data/users.js を直接 import せずに、
// ここの関数を使う。そうしておくと、ステップ9で DB に切り替えるときに、
// このファイルだけを直せば済む。
//
// ⚠️ 全員が使う共通ファイル。関数を足すのは OK、
//    既存の関数の名前や動きを変えるときは先にチームに伝える。

import { users, CURRENT_USER_ID } from './data/users.js';

// 初期データをコピーして使う(元のデータは書き換えない)
const state = {
  users: structuredClone(users),
  currentUserId: CURRENT_USER_ID,
};

/** すべてのユーザ */
export function getAllUsers() {
  return state.users;
}

/** ID でユーザを 1 人探す(見つからなければ undefined) */
export function getUserById(id) {
  return state.users.find((user) => user.id === id);
}

/** 今ログインしているユーザ */
export function getCurrentUser() {
  return getUserById(state.currentUserId);
}

// TODO(ステップ5): 送金処理の関数をここに追加する
//   例: export function transfer(toUserId, amount) { ... }
