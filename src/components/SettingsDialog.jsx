// 設定画面のポップアップの枠。中身(ボタンも)は children に書く
//
// 使い方: <SettingsDialog title="ログアウト" onClose={閉じる処理}>中身</SettingsDialog>
// 外側を押すか Esc キーでも閉じる。busy の間は閉じない。
import { useEffect, useId, useRef } from 'react';
import './SettingsDialog.css';

export default function SettingsDialog({ title, busy = false, onClose, children }) {
  const dialogRef = useRef(null);
  const pressedOutside = useRef(false);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog.open) dialog.showModal();
    return () => dialog.close();
  }, []);

  const close = () => {
    if (!busy) onClose();
  };

  return (
    <dialog
      ref={dialogRef}
      className="settings-dialog"
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
      // 入力欄の文字をなぞって外で離しただけのときは、閉じない
      onPointerDown={(event) => { pressedOutside.current = event.target === dialogRef.current; }}
      onClick={(event) => {
        if (pressedOutside.current && event.target === dialogRef.current) close();
      }}
    >
      <div className="settings-dialog-body">
        <h2 id={titleId}>{title}</h2>
        {children}
      </div>
    </dialog>
  );
}
