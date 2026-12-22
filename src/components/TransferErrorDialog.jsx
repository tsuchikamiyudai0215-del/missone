import { useEffect, useRef } from 'react';
import './TransferErrorDialog.css';

export default function TransferErrorDialog({ message, onClose }) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog ref={ref} className="transfer-error-dialog" aria-labelledby="transfer-error-title"
      aria-describedby="transfer-error-message" onCancel={event => { event.preventDefault(); onClose(); }}>
      <h2 id="transfer-error-title">送金エラー</h2>
      <p id="transfer-error-message">{message}</p>
      <button type="button" autoFocus onClick={onClose}>閉じる</button>
    </dialog>
  );
}
