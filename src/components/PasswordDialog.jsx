// 設定:パスワードの変更
// TODO: 今は画面だけ。サーバーに変更の API ができたら、handleSubmit の最後で送る
import { useState } from 'react';
import PasswordInput from './PasswordInput.jsx';
import SettingsDialog from './SettingsDialog.jsx';

const FIELDS = [
  { name: 'current', label: '今のパスワード' },
  { name: 'next', label: '新しいパスワード' },
  { name: 'confirm', label: '新しいパスワード（もう一度）' },
];

export default function PasswordDialog({ onClose }) {
  const [values, setValues] = useState({ current: '', next: '', confirm: '' });
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const isFilled = FIELDS.every(({ name }) => values[name].length === 4);

  function handleChange(name, text) {
    setValues((current) => ({ ...current, [name]: text }));
    setError('');
    setNotice('');
  }

  function handleSubmit(event) {
    event.preventDefault();
    if (!isFilled) return;
    if (values.next !== values.confirm) return setError('新しいパスワードが一致しません。');
    if (values.next === values.current) return setError('今と違うパスワードを入力してください。');
    setNotice('変更の機能は準備中です。パスワードはまだ変わっていません。');
  }

  return (
    <SettingsDialog title="パスワードの変更" onClose={onClose}>
      <form className="settings-dialog-form" onSubmit={handleSubmit}>
        <p className="settings-dialog-note">数字4桁で入力してください。</p>
        {FIELDS.map(({ name, label }) => (
          <PasswordInput key={name} label={label} value={values[name]} onChange={(text) => handleChange(name, text)} />
        ))}
        {error && <p className="settings-dialog-error" role="alert">{error}</p>}
        {notice && <p className="settings-dialog-note" role="status">{notice}</p>}
        <div className="settings-dialog-buttons">
          <button type="button" onClick={onClose}>閉じる</button>
          <button type="submit" className="settings-dialog-main" disabled={!isFilled}>変更する</button>
        </div>
      </form>
    </SettingsDialog>
  );
}
