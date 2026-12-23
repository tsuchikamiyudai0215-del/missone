// ログイン画面(口座番号とパスワード、または登録済みの顔・指紋)
//
// ログインしていないとき、UsersContext.jsx がどの URL でもこの画面を代わりに出す。
// URL は変えないので、請求リンクを開いた人は、ログインした後そのまま支払い画面に進める。

import { useEffect, useState } from 'react';
import { useLocation } from 'react-router';
import { canUsePasskey, loginWithPasskey } from '../store/passkeys.js';
import { saveToken } from '../store/session.js';
import './Login.css';

// 全角で入力されても使えるように、送る前に半角へ直す
const toHalfWidth = (text) => text.normalize('NFKC').trim();

export default function Login({ onLogin }) {
  const { pathname } = useLocation();
  const [accountNumber, setAccountNumber] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [passkeyReady, setPasskeyReady] = useState(false);

  useEffect(() => {
    let active = true;
    canUsePasskey().then(ready => { if (active) setPasskeyReady(ready); }).catch(() => {});
    return () => { active = false; };
  }, []);

  async function handlePasskey() {
    setSubmitting(true);
    setError('');
    try {
      saveToken(await loginWithPasskey());
      await onLogin();
    } catch (err) {
      setError(err.message);
      setSubmitting(false);
    }
  }

  const canSubmit = /^\d{7}$/.test(toHalfWidth(accountNumber)) && /^\d{4}$/.test(toHalfWidth(password));

  async function handleSubmit(event) {
    event.preventDefault();
    if (!canSubmit || submitting) return;
    setSubmitting(true);
    setError('');
    try {
      const response = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ accountNumber: toHalfWidth(accountNumber), password: toHalfWidth(password) }),
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok || !payload) throw new Error(payload?.error ?? 'サーバーに接続できません。');
      saveToken(payload.token);
      await onLogin();
    } catch (err) {
      setPassword('');
      setError(err.message);
      setSubmitting(false);
    }
  }

  return (
    <main className="screen login">
      <h1>ログイン</h1>
      {pathname.startsWith('/pay/') && <p>請求が届いています。ログインすると、内容を確認できます。</p>}
      {pathname.startsWith('/split/') && <p>割り勘のお願いが届いています。ログインすると、内容を確認できます。</p>}
      {pathname.startsWith('/receive/') && <p>送金が届いています。ログインすると、内容を確認できます。</p>}

      <form className="login-form" onSubmit={handleSubmit}>
        <div className="login-field">
          <label htmlFor="login-account">口座番号（7桁）</label>
          <input id="login-account" type="text" inputMode="numeric" autoComplete="username" maxLength={7} autoFocus
            value={accountNumber} disabled={submitting} onChange={event => setAccountNumber(event.target.value)} />
        </div>
        <div className="login-field">
          <label htmlFor="login-password">パスワード（数字4桁）</label>
          <input id="login-password" type="password" inputMode="numeric" autoComplete="current-password" maxLength={4}
            value={password} disabled={submitting} onChange={event => setPassword(event.target.value)} />
        </div>
        {error && <p className="login-error" role="alert">{error}</p>}
        <button type="submit" className="login-submit" disabled={!canSubmit || submitting}>
          {submitting ? 'ログインしています…' : 'ログイン'}
        </button>
        {passkeyReady && (
          <button type="button" className="login-passkey" disabled={submitting} onClick={handlePasskey}>
            顔・指紋でログイン
          </button>
        )}
      </form>
    </main>
  );
}
