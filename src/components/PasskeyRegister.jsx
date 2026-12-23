// 顔・指紋を登録・解除するボタン(ホームに置く)
//
// 使い方: <PasskeyRegister />
// 顔・指紋が使えないパソコンでは、何も出さない。
import { useEffect, useState } from 'react';
import { canUsePasskey, isPasskeyRegistered, registerPasskey, unregisterPasskey } from '../store/passkeys.js';
import CheckMark from './CheckMark.jsx';
import '../screens/Pay.css'; // 確認ポップアップの見た目は、支払いの確認と同じものを使う
import './PasskeyRegister.css';

export default function PasskeyRegister() {
  const [status, setStatus] = useState('hidden'); // hidden | ready | working | done
  const [error, setError] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      if (!await canUsePasskey()) return;
      const registered = await isPasskeyRegistered();
      if (active) setStatus(registered ? 'done' : 'ready');
    })().catch(() => {}); // 調べられなければ、ボタンを出さない
    return () => { active = false; };
  }, []);

  // 「はい」を押したときだけ、解除する
  async function handleUnregister() {
    setConfirmOpen(false);
    setError('');
    try {
      await unregisterPasskey();
      setStatus('ready');
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleClick() {
    setStatus('working');
    setError('');
    try {
      await registerPasskey();
      setStatus('done');
    } catch (err) {
      setError(err.message);
      setStatus('ready');
    }
  }

  if (status === 'hidden') return null;
  if (status === 'done') {
    return (
      <div className="passkey-register">
        <p className="passkey-register-done"><CheckMark size={18} animated={false} />顔・指紋でログインできます</p>
        <button type="button" className="passkey-register-remove" onClick={() => setConfirmOpen(true)}>登録を解除する</button>
        {error && <p role="alert">{error}</p>}

        {confirmOpen && (
          <div className="pay-confirm-overlay" role="presentation" onClick={() => setConfirmOpen(false)}>
            <div className="pay-confirm-dialog" role="alertdialog" aria-modal="true"
              aria-labelledby="passkey-confirm-title" aria-describedby="passkey-confirm-description"
              onClick={event => event.stopPropagation()}>
              <h2 id="passkey-confirm-title">顔・指紋の登録を解除</h2>
              <p id="passkey-confirm-description">次からは、口座番号とパスワードでログインします。解除しますか？</p>
              <div className="pay-confirm-buttons">
                <button type="button" className="pay-confirm-no" onClick={() => setConfirmOpen(false)}>いいえ</button>
                <button type="button" className="pay-confirm-yes" onClick={handleUnregister}>はい</button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }
  return (
    <div className="passkey-register">
      <button type="button" disabled={status === 'working'} onClick={handleClick}>
        {status === 'working' ? '確認しています…' : '顔・指紋を登録する'}
      </button>
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
