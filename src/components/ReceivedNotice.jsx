// お金が届いたときに、画面の上に出る知らせ。App.jsx に1つだけ置く。
// 押すと取引履歴を開く。しばらくすると自動で消える。
import { useEffect } from 'react';
import { useNavigate } from 'react-router';
import { useUsers } from '../store/UsersContext.jsx';
import { useReceived } from '../store/received.js';
import { formatYen } from '../utils.js';
import './ReceivedNotice.css';

const SHOW_MS = 7000;

function getDetail({ kind, splitName, message }) {
  if (kind === 'split') return `割り勘「${splitName}」の支払い`;
  if (kind === 'request') return message ? `請求の支払い・${message}` : '請求の支払い';
  return message || '送金';
}

export default function ReceivedNotice() {
  const { currentUser } = useUsers();
  const navigate = useNavigate();
  const { items, clear } = useReceived(currentUser);

  useEffect(() => {
    if (!items.length) return undefined;
    const timer = setInterval(() => {
      // 窓やポップアップの裏に隠れて見えない間は、消さずに待つ
      if (!document.hidden && !document.querySelector('dialog[open], [aria-modal="true"]')) clear();
    }, SHOW_MS);
    return () => clearInterval(timer);
  }, [items, clear]);

  if (!items.length) return null;
  const total = items.reduce((sum, item) => sum + item.amount, 0);
  const [first] = items;

  function handleOpen() {
    clear();
    navigate('/request-history');
  }

  return (
    <div className="received-notice" role="status">
      <button type="button" className="received-notice-open" onClick={handleOpen}>
        <span className="received-notice-mark" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 4v15M5 12l7 7 7-7" />
          </svg>
        </span>
        <span className="received-notice-text">
          <strong>{formatYen(total)} を受け取りました</strong>
          <span>{items.length === 1 ? `${first.fromName}さんから・${getDetail(first)}` : `${items.length}件の合計`}</span>
        </span>
      </button>
      <button type="button" className="received-notice-close" aria-label="知らせを閉じる" onClick={clear}>×</button>
    </div>
  );
}
