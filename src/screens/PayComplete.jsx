import { useNavigate } from 'react-router';
import './PayComplete.css';

export default function Complete() {
  const navigate = useNavigate();

  const handleBackHome = () => {
    navigate('/', { replace: true });
  };

  return (
    <main className="complete-screen" aria-labelledby="complete-heading">
      <div className="check-circle" aria-hidden="true">
        <svg viewBox="0 0 80 80" width="84" height="84">
          <circle
            cx="40"
            cy="40"
            r="36"
            fill="none"
            stroke="#16a34a"
            strokeWidth="5"
          />
          <path
            className="check-path"
            d="M24 41l11 11 22-24"
            fill="none"
            stroke="#16a34a"
            strokeWidth="6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>

      <h1 id="complete-heading" className="complete-text">
        支払いが完了しました
      </h1>

      <button className="btn-secondary" type="button" onClick={handleBackHome}>
        トップ画面に戻る
      </button>
    </main>
  );
}