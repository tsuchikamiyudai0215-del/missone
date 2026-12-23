// フレンド(送金先として登録してある人)をサーバーから取り出す
import { apiFetch } from './session.js';

/** 自分が登録しているフレンドの一覧。{ accountNumber, name, icon } の配列を返す */
export async function getFriends(signal) {
  const response = await apiFetch('/api/friends', { cache: 'no-store', signal });
  if (!response.ok) throw new Error('フレンドを取得できませんでした。');
  const { friends } = await response.json();
  return friends;
}
