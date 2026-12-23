import { useEffect, useRef, useState } from 'react';
import { formatYen } from '../utils.js';
import { getTransferReceiveUrl, getTransferShareText, transferLinkStatus } from '../store/transferLinks.js';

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

export function TransferLinkShare({ link }) {
  const url = getTransferReceiveUrl(link.transferLinkId);
  // リンクだけでなく、誰からのいくらの送金かと期限も一緒にコピーする
  const shareText = getTransferShareText(link);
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
      await navigator.clipboard.writeText(shareText);
      setManualCopy(false);
      setCopyStatus('メッセージとリンクをコピーしました。');
    } catch {
      setManualCopy(true);
      inputRef.current?.select();
      setCopyStatus('自動コピーできませんでした。選択された文を手動でコピーしてください。');
    }
  }

  return (
    <section className="transfer-link-share">
      <h2>共有用リンク</h2>
      <p className="transfer-link-note">このリンクを送金相手に共有してください。最初に受け取り手続きをした1名のみ受け取れます。</p>
      <a className="transfer-link-url" href={url}>{url}</a>
      {manualCopy && (
        <textarea className="transfer-link-url" aria-label="手動コピー用の文" ref={inputRef} rows={6} value={shareText} readOnly
          onFocus={event => event.currentTarget.select()} />
      )}
      <button type="button" className="transfer-link-primary" onClick={copyLink}>リンクをコピー</button>
      {copyStatus && <p role="status" className="transfer-link-note">{copyStatus}</p>}
    </section>
  );
}
