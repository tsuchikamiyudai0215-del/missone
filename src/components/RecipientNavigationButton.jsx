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
      送金する
    </button>
  );
}
