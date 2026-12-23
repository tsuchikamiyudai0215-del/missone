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
      <svg aria-hidden="true" viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M9 6h12M9 12h12M9 18h12M3 6h1M3 12h1M3 18h1" />
      </svg>
      <span>請求履歴</span>
    </button>
  );
}
