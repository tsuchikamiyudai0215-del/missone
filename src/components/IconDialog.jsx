// 設定:アイコンの変更
//
// 画像は配布された素材。Git に上げられないので、各自のパソコンの public/provided/ に置く。
// TODO: 今は選ぶ画面だけ。サーバーに保存の API ができたら、handleSave で送る
import { useState } from 'react';
import { useUsers } from '../store/UsersContext.jsx';
import SettingsDialog from './SettingsDialog.jsx';
import UserIcon from './UserIcon.jsx';
import './IconDialog.css';

const ICONS = [1, 2, 3, 4, 5, 6].map((number) => ({
  label: `アイコン${number}`,
  src: `/provided/human${number}.png.png`,
}));
const OPTIONS = [{ label: '名前の1文字目', src: '' }, ...ICONS];

export default function IconDialog({ onClose }) {
  const { currentUser } = useUsers();
  const [selected, setSelected] = useState(currentUser.icon);
  const [notice, setNotice] = useState('');

  function handleSelect(src) {
    setSelected(src);
    setNotice('');
  }

  function handleSave() {
    setNotice('保存の機能は準備中です。アイコンはまだ変わっていません。');
  }

  return (
    <SettingsDialog title="アイコンの変更" onClose={onClose}>
      <div className="icon-dialog-preview">
        <UserIcon user={{ ...currentUser, icon: selected }} size="lg" />
      </div>
      <div className="icon-dialog-options" role="group" aria-label="アイコンを選ぶ">
        {OPTIONS.map(({ label, src }) => (
          <button key={label} type="button" aria-label={label} aria-pressed={selected === src} onClick={() => handleSelect(src)}>
            <UserIcon user={{ ...currentUser, icon: src }} />
          </button>
        ))}
      </div>
      {notice && <p className="settings-dialog-note" role="status">{notice}</p>}
      <div className="settings-dialog-buttons">
        <button type="button" onClick={onClose}>閉じる</button>
        <button type="button" className="settings-dialog-main" disabled={selected === currentUser.icon} onClick={handleSave}>変更する</button>
      </div>
    </SettingsDialog>
  );
}
