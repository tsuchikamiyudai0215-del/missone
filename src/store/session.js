// ログインの合鍵(トークン)を、窓ごとに覚えておく場所
//
// sessionStorage は窓(タブ)ごとに別々なので、窓を並べると別の人としてログインできる。
// 再読み込みしても残り、窓を閉じると消える。
//
// ⚠️ サーバーの /api を呼ぶときは、fetch の代わりに apiFetch を使う(合鍵を付けて送るため)

const TOKEN_KEY = 'sessionToken';
const NOTICE_HOME_KEY = 'requestNoticeHomeVisited';

export function saveToken(token) {
  sessionStorage.setItem(TOKEN_KEY, token);
  sessionStorage.removeItem(NOTICE_HOME_KEY);
}

export function clearToken() {
  sessionStorage.removeItem(TOKEN_KEY);
  sessionStorage.removeItem(NOTICE_HOME_KEY);
}

// ログイン後、最初にホームで通知を取得できたときだけポップアップを判定する。
export function claimFirstNoticeHome() {
  if (sessionStorage.getItem(NOTICE_HOME_KEY)) return false;
  sessionStorage.setItem(NOTICE_HOME_KEY, '1');
  return true;
}

/** 使い方は fetch と同じ。ログインの合鍵を付けて送る */
export function apiFetch(url, options = {}) {
  const token = sessionStorage.getItem(TOKEN_KEY);
  return fetch(url, {
    ...options,
    headers: { ...options.headers, ...(token ? { Authorization: `Bearer ${token}` } : {}) },
  });
}
