// STEP4: 送金ボタン。送金処理自体は画面側の onClick で行う。
import './TransferButton.css';

export default function TransferButton({ disabled, onClick }) {
  return (
    <button type="button" className="transfer-button" disabled={disabled} onClick={onClick}>
      送金する
    </button>
  );
}
