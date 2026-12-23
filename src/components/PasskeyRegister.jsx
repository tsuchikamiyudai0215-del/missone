// 顔・指紋を登録・変更・解除する(設定の PasskeyDialog の中身)
//
// どの操作も、先に今のパスワードを入力してもらう。確かめるのはサーバー(server/passkeys.js)。
// 使い方: <PasskeyRegister onClose={ポップアップを閉じる処理} />
// ボタンの見た目は SettingsDialog.css のものを使う。
import { useEffect, useState } from 'react';
import { canUsePasskey, isPasskeyRegistered, registerPasskey, unregisterPasskey } from '../store/passkeys.js';
import CheckMark from './CheckMark.jsx';
import PasswordInput from './PasswordInput.jsx';
import './PasskeyRegister.css';

const ACTIONS = {
  register: {
    label: '登録する',
    note: '登録するには、今のパスワードを入力してください。',
    run: registerPasskey,
    registered: true,
    doneText: '顔・指紋を登録しました',
  },
  change: {
    label: '変更する',
    note: '変更するには、今のパスワードを入力してください。前の登録は使えなくなります。',
    run: registerPasskey,
    registered: true,
    doneText: '顔・指紋を変更しました',
  },
  remove: {
    label: '解除する',
    note: '解除するには、今のパスワードを入力してください。次からは、口座番号とパスワードでログインします。',
    run: unregisterPasskey,
    registered: false,
    doneText: '',
  },
};

export default function PasskeyRegister({ onClose }) {
  const [info, setInfo] = useState(null); // { registered: 登録済みか, usable: このパソコンで使えるか }
  const [loadError, setLoadError] = useState(false);
  const [action, setAction] = useState(null); // パスワードを入力してもらっている操作
  const [doneText, setDoneText] = useState('');

  useEffect(() => {
    let active = true;
    Promise.all([isPasskeyRegistered(), canUsePasskey()])
      .then(([registered, usable]) => { if (active) setInfo({ registered, usable }); })
      .catch(() => { if (active) setLoadError(true); });
    return () => { active = false; };
  }, []);

  function handleDone() {
    setInfo({ ...info, registered: action.registered });
    setDoneText(action.doneText);
    setAction(null);
  }

  if (action) return <PasswordStep action={action} onBack={() => setAction(null)} onDone={handleDone} />;

  return (
    <>
      {loadError && <p className="settings-dialog-error" role="alert">登録の状況を確認できませんでした。もう一度開いてください。</p>}
      {!info && !loadError && <p className="settings-dialog-note" role="status">登録の状況を確認しています…</p>}
      {info?.registered && (
        <p className="passkey-register-done" role="status">
          <CheckMark size={18} animated={false} />{doneText || '顔・指紋を登録済みです'}
        </p>
      )}
      {info && !info.registered && (
        <p className="settings-dialog-note">
          {info.usable
            ? '登録すると、次から顔・指紋だけでログインできます。顔や指紋のデータは、アプリには届きません。'
            : 'このパソコンでは、顔・指紋を使えません。'}
        </p>
      )}

      {info?.registered && (
        <div className="settings-dialog-buttons">
          <button type="button" onClick={() => setAction(ACTIONS.remove)}>解除する</button>
          {info.usable && (
            <button type="button" className="settings-dialog-main" onClick={() => setAction(ACTIONS.change)}>変更する</button>
          )}
        </div>
      )}
      <div className="settings-dialog-buttons">
        <button type="button" onClick={onClose}>閉じる</button>
        {info?.usable && !info.registered && (
          <button type="button" className="settings-dialog-main" onClick={() => setAction(ACTIONS.register)}>登録する</button>
        )}
      </div>
    </>
  );
}

// 今のパスワードを入力してもらい、合っていれば操作を行う
function PasswordStep({ action, onBack, onDone }) {
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(event) {
    event.preventDefault();
    if (busy || password.length !== 4) return;
    setBusy(true);
    setError('');
    try {
      await action.run(password);
      onDone();
    } catch (err) {
      setPassword('');
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <form className="settings-dialog-form" onSubmit={handleSubmit}>
      <p className="settings-dialog-note">{action.note}</p>
      <PasswordInput label="今のパスワード（数字4桁）" value={password} autoFocus disabled={busy}
        onChange={(text) => { setPassword(text); setError(''); }} />
      {error && <p className="settings-dialog-error" role="alert">{error}</p>}
      <div className="settings-dialog-buttons">
        <button type="button" disabled={busy} onClick={onBack}>戻る</button>
        <button type="submit" className="settings-dialog-main" disabled={busy || password.length !== 4}>
          {busy ? '確認しています…' : action.label}
        </button>
      </div>
    </form>
  );
}
