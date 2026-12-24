// 設定:アイコンの変更
//
// 画像は配布された素材。Git に上げられないので、各自のパソコンの public/provided/ に置く。
// 選べる画像を変えるときは、server/users/api.js の ICON_PATTERN も直す
import { useState } from 'react';
import { useUsers } from '../store/UsersContext.jsx';
import { apiFetch } from '../store/session.js';
import SettingsDialog from './SettingsDialog.jsx';
import UserIcon from './UserIcon.jsx';
import './IconDialog.css';

const ICONS = [1, 2, 3, 4, 5, 6].map((number) => ({
  label: `アイコン${number}`,
  src: `/provided/human${number}.png.png`,
}));
const OPTIONS = [{ label: '名前の1文字目', src: '' }, ...ICONS];

async function saveIcon(icon) {
  const response = await apiFetch('/api/users/icon', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ icon }),
  }).catch(() => null);
  if (response?.ok) return;
  const payload = await response?.json().catch(() => null);
  throw new Error(payload?.error ?? 'アイコンを変更できませんでした。もう一度お試しください。');
}

export default function IconDialog({ onClose }) {
  const { currentUser, refreshUsers } = useUsers();
  const [selected, setSelected] = useState(currentUser.icon);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [imageMissing, setImageMissing] = useState(false);

  function handleSelect(src) {
    setSelected(src);
    setNotice('');
    setError('');
  }

  // TODO: 今はボタンだけ。写真を選んで追加する機能は、まだ作っていない
  function handleAddPhoto() {
    setError('');
    setNotice('写真から好きなアイコンを追加できる機能です。今は準備中です。');
  }

  async function handleSave() {
    setBusy(true);
    setNotice('');
    setError('');
    try {
      await saveIcon(selected);
      await refreshUsers().catch(() => {}); // 失敗しても、数秒ごとの自動の取り直しで変わる
      setNotice('アイコンを変更しました。');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <SettingsDialog title="アイコンの変更" busy={busy} onClose={onClose}>
      <div className="icon-dialog-preview">
        <UserIcon user={{ ...currentUser, icon: selected }} size="lg" />
      </div>
      {/* 画像の読み込みの失敗は、外側へは onErrorCapture でだけ伝わる */}
      <div className="icon-dialog-options" role="group" aria-label="アイコンを選ぶ" onErrorCapture={() => setImageMissing(true)}>
        {OPTIONS.map(({ label, src }) => (
          <button key={label} type="button" aria-label={label} aria-pressed={selected === src} disabled={busy} onClick={() => handleSelect(src)}>
            <UserIcon user={{ ...currentUser, icon: src }} />
          </button>
        ))}
        <button type="button" className="icon-dialog-add" aria-label="写真から追加" disabled={busy} onClick={handleAddPhoto}>
          <span>
            <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true">
              <path d="M12 5v14M5 12h14" />
            </svg>
          </span>
        </button>
      </div>
      {imageMissing && (
        <p className="settings-dialog-note">
          アイコンの画像がこのパソコンにありません。public/provided に画像を置いてください。
        </p>
      )}
      {notice && <p className="settings-dialog-note" role="status">{notice}</p>}
      {error && <p className="settings-dialog-error" role="alert">{error}</p>}
      <div className="settings-dialog-buttons">
        <button type="button" disabled={busy} onClick={onClose}>閉じる</button>
        <button type="button" className="settings-dialog-main" disabled={busy || selected === currentUser.icon} onClick={handleSave}>
          {busy ? '変更しています…' : '変更する'}
        </button>
      </div>
    </SettingsDialog>
  );
}
