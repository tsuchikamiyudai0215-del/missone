import { useEffect, useRef, useState } from 'react';
import { getShareText } from '../store/paymentRequests.js';
import { formatYen } from '../utils.js';
import CheckMark from './CheckMark.jsx';
import './RequestLinkCard.css';

export default function RequestLinkCard({
  request,
  requesterName,
  link,
  reissued = false,
  initialCopyStatus = '',
}) {
  const [copyStatus, setCopyStatus] = useState(initialCopyStatus);
  const inputRef = useRef(null);
  const [manualCopy, setManualCopy] = useState(false);

  useEffect(() => {
    if (manualCopy) {
      inputRef.current?.focus();
      inputRef.current?.select();
    }
  }, [manualCopy]);
  const date = new Intl.DateTimeFormat('ja-JP', {
    year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
  }).format(new Date(request.createdAt));

  // リンクだけでなく、誰からのいくらの請求かと期限も一緒にコピーする
  const shareText = getShareText(request);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(shareText);
      setManualCopy(false);
      setCopyStatus('メッセージとリンクをコピーしました。');
    } catch {
      setManualCopy(true);
      setCopyStatus('自動コピーできませんでした。選択された文を手動でコピーしてください。');
    }
  }

  return (
    <section className="request-link-card">
      <div className="request-link-card-success"><CheckMark color="var(--color-main)" /></div>
      <h2>{reissued ? '請求リンクを再発行しました' : '請求リンクを作成しました'}</h2>
      <dl className="request-link-card-details">
        <div><dt>請求金額</dt><dd className="request-link-card-amount">{formatYen(request.amount)}</dd></div>
        <div><dt>メッセージ</dt><dd>{request.message || 'なし'}</dd></div>
        <div><dt>請求者</dt><dd>{requesterName}</dd></div>
        <div><dt>請求日時</dt><dd>{date}</dd></div>
      </dl>
      <div className="request-link-card-copy">
        <span className="request-link-card-label">共有用リンク</span>
        <a className="request-link-card-url" href={link}>{link}</a>
        {manualCopy && <textarea aria-label="手動コピー用の文" rows={6} ref={inputRef} value={shareText} readOnly
          onFocus={event => event.currentTarget.select()} />}
        <button type="button" onClick={copyLink}>リンクをコピー</button>
        {copyStatus && <p role="status">{copyStatus}</p>}
      </div>
    </section>
  );
}
