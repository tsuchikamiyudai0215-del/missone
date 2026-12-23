// 設定画面(ホーム右上の歯車から開く)
//
// 項目を押すと、それぞれのポップアップを開く。中身は components/ の各ファイルに書く。
import { useState } from 'react';
import { Link } from 'react-router';
import IconDialog from '../components/IconDialog.jsx';
import PasskeyDialog from '../components/PasskeyDialog.jsx';
import PasswordDialog from '../components/PasswordDialog.jsx';
import LogoutDialog from '../components/LogoutDialog.jsx';
import './Settings.css';

const ITEMS = [
  { label: 'アイコンの変更', Dialog: IconDialog },
  { label: '顔・指紋の登録と解除', Dialog: PasskeyDialog },
  { label: 'パスワードの変更', Dialog: PasswordDialog },
  { label: 'ログアウト', Dialog: LogoutDialog },
];

export default function Settings() {
  const [opened, setOpened] = useState(null); // 開いているポップアップの項目
  const Dialog = opened?.Dialog;

  return (
    <main className="screen settings">
      <header>
        <Link className="settings-back" to="/">‹ ホーム</Link>
        <h1>設定</h1>
      </header>

      <ul className="settings-list">
        {ITEMS.map((item) => (
          <li key={item.label}>
            <button type="button" aria-haspopup="dialog" onClick={() => setOpened(item)}>
              <span>{item.label}</span>
              <span className="settings-chevron" aria-hidden="true">›</span>
            </button>
          </li>
        ))}
      </ul>

      {Dialog && <Dialog onClose={() => setOpened(null)} />}
    </main>
  );
}
