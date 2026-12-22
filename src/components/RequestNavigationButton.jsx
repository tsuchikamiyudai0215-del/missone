// STEP7: 請求リンク作成画面へ移動する。
import { useNavigate } from 'react-router';
import './RequestNavigationButton.css';

export default function RequestNavigationButton() {
  const navigate = useNavigate();

  return (
    <button type="button" className="request-navigation-button" onClick={() => navigate('/request')}>
      請求する
    </button>
  );
}
