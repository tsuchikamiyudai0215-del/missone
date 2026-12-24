// 設定:顔・指紋の登録と解除(中身は PasskeyRegister)
import PasskeyRegister from './PasskeyRegister.jsx';
import SettingsDialog from './SettingsDialog.jsx';

export default function PasskeyDialog({ onClose }) {
  return (
    <SettingsDialog title="顔・指紋の登録と解除" onClose={onClose}>
      <PasskeyRegister onClose={onClose} />
    </SettingsDialog>
  );
}
