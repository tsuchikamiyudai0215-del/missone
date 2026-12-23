// 設定:顔・指紋の登録と解除
// TODO: 中身は調整中。できたら、ホームの PasskeyRegister をここに移し、解除も付ける
import SettingsDialog from './SettingsDialog.jsx';

export default function PasskeyDialog({ onClose }) {
  return (
    <SettingsDialog title="顔・指紋の登録と解除" onClose={onClose}>
      <p className="settings-dialog-note">この機能は準備中です。</p>
      <div className="settings-dialog-buttons">
        <button type="button" onClick={onClose}>閉じる</button>
      </div>
    </SettingsDialog>
  );
}
