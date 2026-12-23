// 割り勘を作る画面へ移動するボタン。見た目は Home.css の .home-actions で決まる
import { useNavigate } from 'react-router';

export default function SplitNavigationButton() {
  const navigate = useNavigate();

  return (
    <button type="button" className="split-navigation-button" onClick={() => navigate('/split')}>
      <svg aria-hidden="true" viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="9" />
        <path d="M12 12V3M12 12l7.8 4.5M12 12l-7.8 4.5" />
      </svg>
      <span>割り勘</span>
    </button>
  );
}
