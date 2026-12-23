// ログイン画面
//
// ログインしていないとき、UsersContext.jsx がどの URL でもこの画面を代わりに出す。
// URL は変えないので、請求リンクを開いた人は、ログインした後そのまま支払い画面に進める。

import { useEffect, useState } from 'react';
import { useLocation } from 'react-router';
import { saveToken } from '../store/session.js';
import UserIcon from '../components/UserIcon.jsx';
import './Login.css';

async function readJson(response) {
  const payload = await response.json().catch(() => null);
  if (!response.ok || !payload) throw new Error(payload?.error ?? 'サーバーに接続できません。');
  return payload;
}

export default function Login({ onLogin }) {
  const { pathname } = useLocation();
  const [users, setUsers] = useState([]);
  const [selected, setSelected] = useState(null);
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    fetch('/api/login-users').then(readJson)
      .then(payload => { if (active) setUsers(payload.users); })
      .catch(() => { if (active) setError('サーバーに接続できません。画面を開き直してください。'); });
    return () => { active = false; };
  }, []);

  function choose(user) {
    setSelected(user);
    setPin('');
    setError('');
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const { token } = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ accountNumber: selected.accountNumber, pin }),
      }).then(readJson);
      saveToken(token);
      await onLogin();
    } catch (err) {
      setPin('');
      setError(err.message);
      setSubmitting(false);
    }
  }

  return (
    <main className="screen login">
      <h1>ログイン</h1>
      {pathname.startsWith('/pay/') && <p>請求が届いています。ログインすると、内容を確認できます。</p>}

      {!selected && (
        <ul className="login-users">
          {users.map(user => (
            <li key={user.accountNumber}>
              <button type="button" className="login-user" onClick={() => choose(user)}>
                <UserIcon user={user} size="sm" />
                {user.name}
              </button>
            </li>
          ))}
        </ul>
      )}

      {selected && (
        <form className="login-form" onSubmit={handleSubmit}>
          <div className="login-selected">
            <UserIcon user={selected} size="sm" />
            {selected.name}
          </div>
          <label htmlFor="login-pin">暗証番号(4桁)</label>
          <input id="login-pin" type="password" inputMode="numeric" autoComplete="off" maxLength={4} autoFocus
            value={pin} disabled={submitting}
            onChange={event => setPin(event.target.value.replace(/\D/g, ''))} />
          <button type="submit" className="login-submit" disabled={pin.length !== 4 || submitting}>
            {submitting ? 'ログインしています…' : 'ログイン'}
          </button>
          <button type="button" className="login-back" onClick={() => choose(null)}>別の人を選ぶ</button>
        </form>
      )}

      {error && <p className="login-error" role="alert">{error}</p>}
    </main>
  );
}
