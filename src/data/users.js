// アプリのユーザの初期データ
//
// ⚠️ 全員が使う共通ファイル。項目(name, balance など)を増やす・名前を変えるときは、
//    先にチームに伝える。
//
// - balance(残高)は整数(円)で持つ
// - icon は画像のパス。提供画像を使うときは public/provided/ に置いて
//   '/provided/ファイル名.png' のように書く(Git には上がらない)
// - 画面を再読み込みすると、残高などはこの初期値に戻る(DB はステップ9で検討)

/** 今ログインしている(アプリを使っている)ユーザの ID */
export const CURRENT_USER_ID = 'u1';

export const users = [
  { id: 'u1', name: '山田 太郎', accountNumber: '1234567', balance: 50000, icon: '' },
  { id: 'u2', name: '佐藤 花子', accountNumber: '2345678', balance: 30000, icon: '' },
  { id: 'u3', name: '鈴木 一郎', accountNumber: '3456789', balance: 12000, icon: '' },
  { id: 'u4', name: '高橋 美咲', accountNumber: '4567890', balance: 80000, icon: '' },
];
