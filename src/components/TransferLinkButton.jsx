// ステップ11: 送金URL作成画面への遷移ボタン
//
// ⚠️ 遷移先の画面担当者と App.jsx の path が決まったら、下の TRANSFER_LINK_PATH を合わせる
import { useNavigate } from 'react-router';
import './TransferLinkButton.css';

const TRANSFER_LINK_PATH = '/transfer-link';

export default function TransferLinkButton({ to = TRANSFER_LINK_PATH }) {
  const navigate = useNavigate();

  return (
    <button
      type="button"
      className="transfer-link-button"
      onClick={() => navigate(to)}
    >
      <svg
        className="transfer-link-button-icon"
        viewBox="0 0 24 24"
        width="22"
        height="22"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
        <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
      </svg>
      <span>URLで送金</span>
    </button>
  );
}
