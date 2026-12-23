import { useEffect, useRef, useState } from 'react';
import { formatYen } from '../utils.js';
import { transferLinkStatus } from '../store/transferLinks.js';

const dateFormatter = new Intl.DateTimeFormat('ja-JP', {
  year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
});

export default function TransferLinkCard({ link }) {
  return (
    <section className="transfer-link-card" aria-label="送金リンクの内容">
      <p className="transfer-link-status" role="status">
        {link.isRecipient && link.status === 'received' ? '受け取りが完了しました' : transferLinkStatus[link.status]}
      </p>
      {link.amount != null && (
        <dl className="transfer-link-details">
          <div><dt>送金額</dt><dd className="transfer-link-amount">{formatYen(link.amount)}</dd></div>
          <div><dt>送金元</dt><dd>{link.senderName}</dd></div>
          {link.recipientName && <div><dt>受取人</dt><dd>{link.recipientName}</dd></div>}
          <div><dt>メッセージ</dt><dd>{link.message || 'なし'}</dd></div>
          <div><dt>有効期限</dt><dd>{dateFormatter.format(new Date(link.expiresAt))}</dd></div>
        </dl>
      )}
    </section>
  );
}

export function TransferLinkShare({ url }) {
  const [copyStatus, setCopyStatus] = useState('');
  const [manualCopy, setManualCopy] = useState(false);
  const inputRef = useRef(null);

  useEffect(() => {
    if (manualCopy) {
      inputRef.current?.focus();
      inputRef.current?.select();
    }
  }, [manualCopy]);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(url);
      setManualCopy(false);
      setCopyStatus('リンクをコピーしました。');
    } catch {
      setManualCopy(true);
      inputRef.current?.select();
      setCopyStatus('自動コピーできなかったため、表示されたURLを手動でコピーしてください。');
    }
  }

  return (
    <section className="transfer-link-share">
      <h2>共有用リンク</h2>
      <p className="transfer-link-note">リンクを受け取った人が先着で1回だけ受け取れます。送りたい相手に共有してください。</p>
      {manualCopy ? (
        <textarea className="transfer-link-url" aria-label="手動コピー用URL" ref={inputRef} rows={3} value={url} readOnly />
      ) : (
        <a className="transfer-link-url" href={url}>{url}</a>
      )}
      <button type="button" className="transfer-link-primary" onClick={copyLink}>リンクをコピー</button>
      {copyStatus && <p role="status" className="transfer-link-note">{copyStatus}</p>}
    </section>
  );
}
