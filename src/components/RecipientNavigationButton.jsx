// STEP2: 送金先一覧への遷移ボタン。
import { useRecipientNavigation } from './useRecipientNavigation.js';
import './RecipientNavigationButton.css';

export default function RecipientNavigationButton() {
  const navigateToRecipients = useRecipientNavigation();

  return (
    <button
      type="button"
      className="recipient-navigation-button"
      onClick={navigateToRecipients}
    >
      <svg aria-hidden="true" viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M5 19 19 5M8 5h11v11" />
      </svg>
      <span>送金する</span>
    </button>
  );
}
