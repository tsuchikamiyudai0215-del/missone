// かざして送金の画面へ移動するボタン。並べ方は Home.css で決まる
import { useNavigate } from 'react-router';

export default function TapNavigationButton() {
  const navigate = useNavigate();

  return (
    <button type="button" className="tap-navigation-button" onClick={() => navigate('/tap')}>
      <svg aria-hidden="true" viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <rect x="2.5" y="5" width="6" height="14" rx="1.5" />
        <rect x="15.5" y="5" width="6" height="14" rx="1.5" />
        <path d="M11 9.5a4 4 0 0 1 0 5M13 9.5a4 4 0 0 0 0 5" />
      </svg>
      <span>かざして送る・受け取る</span>
    </button>
  );
}
