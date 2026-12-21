// 画面の切り替え(ルーター)
//
// URL の「#/」より後ろで、どの画面を表示するかを決める。
//   #/home                    → ホーム画面
//   #/recipients              → 送金宛先一覧
//   #/transfer?to=u2          → 送金画面(to に宛先のユーザ ID)
//   #/complete                → 送金完了画面
//
// 画面を移動するときは navigate() を使う。
//   例: navigate('transfer', { to: 'u2' })
//
// ⚠️ 全員が使う共通ファイル。新しい画面を足すときは、チームに一言伝えてから
//    下の routes に 1 行追加する。

import { renderHome } from './screens/home.js';
import { renderRecipients } from './screens/recipients.js';
import { renderTransfer } from './screens/transfer.js';
import { renderComplete } from './screens/complete.js';

const routes = {
  home: renderHome,
  recipients: renderRecipients,
  transfer: renderTransfer,
  complete: renderComplete,
};

/** 別の画面に移動する */
export function navigate(name, params = {}) {
  const query = new URLSearchParams(params).toString();
  location.hash = `#/${name}${query ? `?${query}` : ''}`;
}

/** 今の URL から、画面の名前とパラメータを取り出す */
function parseHash() {
  const [path, query] = location.hash.replace(/^#\/?/, '').split('?');
  return {
    name: path || 'home',
    params: Object.fromEntries(new URLSearchParams(query)),
  };
}

export function startRouter(app) {
  const render = () => {
    const { name, params } = parseHash();
    const renderScreen = routes[name] ?? routes.home;
    app.innerHTML = '';
    renderScreen(app, params);
  };
  window.addEventListener('hashchange', render);
  render();
}
