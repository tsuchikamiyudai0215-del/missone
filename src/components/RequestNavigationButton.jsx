// STEP7: 請求リンク作成画面へ移動する。
import { useNavigate } from 'react-router';
import './RequestNavigationButton.css';

export default function RequestNavigationButton() {
  const navigate = useNavigate();

  return (
    <button type="button" className="request-navigation-button" onClick={() => navigate('/request')}>
      <svg aria-hidden="true" viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <rect x="5" y="3" width="14" height="18" rx="2" />
        <path d="M9 8h6M9 12h6M9 16h4" />
      </svg>
      <span>請求する</span>
    </button>
  );
}
