// 設定:ログアウトの確認
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useUsers } from '../store/UsersContext.jsx';
import SettingsDialog from './SettingsDialog.jsx';

export default function LogoutDialog({ onClose }) {
  const { logout } = useUsers();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function handleLogout() {
    setBusy(true);
    setError('');
    try {
      await logout();
      navigate('/', { replace: true }); // 次にログインした人には、設定ではなくホームを見せる
    } catch {
      setError('ログアウトできませんでした。もう一度お試しください。');
      setBusy(false);
    }
  }

  return (
    <SettingsDialog title="ログアウト確認" busy={busy} onClose={onClose}>
      <p>本当にログアウトしますか？</p>
      {error && <p className="settings-dialog-error" role="alert">{error}</p>}
      <div className="settings-dialog-buttons">
        <button type="button" disabled={busy} onClick={onClose}>いいえ</button>
        <button type="button" className="settings-dialog-main" disabled={busy} onClick={handleLogout}>はい</button>
      </div>
    </SettingsDialog>
  );
}
