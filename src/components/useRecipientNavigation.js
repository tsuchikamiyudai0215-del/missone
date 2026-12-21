import { useNavigate } from 'react-router';

// STEP2: App.jsx に登録済みの送金先一覧へ移動する。
export function useRecipientNavigation() {
  const navigate = useNavigate();

  return () => navigate('/recipients');
}
