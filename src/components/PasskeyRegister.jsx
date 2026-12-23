// 顔・指紋を登録するボタン(ホームに置く)
//
// 使い方: <PasskeyRegister />
// 顔・指紋が使えないパソコンでは、何も出さない。
import { useEffect, useState } from 'react';
import { canUsePasskey, isPasskeyRegistered, registerPasskey } from '../store/passkeys.js';
import CheckMark from './CheckMark.jsx';
import './PasskeyRegister.css';

export default function PasskeyRegister() {
  const [status, setStatus] = useState('hidden'); // hidden | ready | working | done
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    (async () => {
      if (!await canUsePasskey()) return;
      const registered = await isPasskeyRegistered();
      if (active) setStatus(registered ? 'done' : 'ready');
    })().catch(() => {}); // 調べられなければ、ボタンを出さない
    return () => { active = false; };
  }, []);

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
  if (status === 'done') return <p className="passkey-register-done"><CheckMark size={18} animated={false} />顔・指紋でログインできます</p>;
  return (
    <div className="passkey-register">
      <button type="button" disabled={status === 'working'} onClick={handleClick}>
        {status === 'working' ? '確認しています…' : '顔・指紋を登録する'}
      </button>
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
