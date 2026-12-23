// ログインの合鍵(トークン)を、窓ごとに覚えておく場所
//
// sessionStorage は窓(タブ)ごとに別々なので、窓を並べると別の人としてログインできる。
// 再読み込みしても残り、窓を閉じると消える。
//
// ⚠️ サーバーの /api を呼ぶときは、fetch の代わりに apiFetch を使う(合鍵を付けて送るため)

const TOKEN_KEY = 'sessionToken';

export function saveToken(token) {
  sessionStorage.setItem(TOKEN_KEY, token);
}

export function clearToken() {
  sessionStorage.removeItem(TOKEN_KEY);
}

/** 使い方は fetch と同じ。ログインの合鍵を付けて送る */
export function apiFetch(url, options = {}) {
  const token = sessionStorage.getItem(TOKEN_KEY);
  return fetch(url, {
    ...options,
    headers: { ...options.headers, ...(token ? { Authorization: `Bearer ${token}` } : {}) },
  });
}
