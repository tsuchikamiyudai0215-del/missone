// 顔・指紋(パスキー)の登録とログイン
//
// 顔や指紋を読み取るのはブラウザと Windows Hello で、アプリには「確認できた」という署名だけが届く。
import {
  platformAuthenticatorIsAvailable, startAuthentication, startRegistration,
} from '@simplewebauthn/browser';
import { apiFetch } from './session.js';

async function call(path, body) {
  const response = await apiFetch('/api/passkeys' + path, body === undefined ? { cache: 'no-store' } : {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const payload = await response.json().catch(() => null);
  if (!response.ok || !payload) throw new Error(payload?.error ?? 'サーバーに接続できません。');
  return payload;
}

// ブラウザのエラーは英語なので、よくあるものだけ日本語にする
function toMessage(error) {
  if (error.name === 'NotAllowedError') return new Error('顔・指紋の確認が取り消されたか、時間が切れました。');
  if (error.name === 'InvalidStateError') return new Error('このパソコンには、もう登録されています。');
  return error;
}

/** このパソコンで顔・指紋(Windows Hello など)が使えるか */
export function canUsePasskey() {
  return window.isSecureContext ? platformAuthenticatorIsAvailable() : Promise.resolve(false);
}

export async function isPasskeyRegistered() {
  return (await call('')).registered;
}

/** ログイン中の人の顔・指紋を登録する。登録済みなら、新しいものに置きかえる。password は今のパスワード */
export async function registerPasskey(password) {
  const { challengeId, options } = await call('/register-options', { password });
  const response = await startRegistration({ optionsJSON: options }).catch(error => { throw toMessage(error); });
  await call('/register', { challengeId, response });
}

/** ログイン中の人の顔・指紋の登録を解除する。password は今のパスワード */
export async function unregisterPasskey(password) {
  await call('/unregister', { password });
}

/** 顔・指紋でログインし、合鍵(トークン)を返す */
export async function loginWithPasskey() {
  const { challengeId, options } = await call('/login-options', {});
  const response = await startAuthentication({ optionsJSON: options }).catch(error => { throw toMessage(error); });
  return (await call('/login', { challengeId, response })).token;
}
