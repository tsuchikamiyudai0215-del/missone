// ステップ9: 請求状況確認画面(/request-history)への遷移ボタン
import { useNavigate } from 'react-router';
import './RequestHistoryButton.css';

export default function RequestHistoryButton() {
  const navigate = useNavigate();

  return (
    <button
      type="button"
      className="request-history-button"
      onClick={() => navigate('/request-history')}
    >
      請求状況を確認
    </button>
  );
}
