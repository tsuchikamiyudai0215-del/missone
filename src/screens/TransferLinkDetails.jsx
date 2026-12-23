import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router';
import TransferLinkCard, { TransferLinkShare } from '../components/TransferLinkCard.jsx';
import { useUsers } from '../store/UsersContext.jsx';
import {
  cancelTransferLink, getTransferLink, getTransferReceiveUrl, receiveTransferLink,
} from '../store/transferLinks.js';
import './TransferLink.css';

export default function TransferLinkDetails({ receive = false }) {
  const { transferLinkId } = useParams();
  const { currentUser, refreshUsers } = useUsers();
  return (
    <TransferLinkScreen key={`${currentUser.accountNumber}:${receive}:${transferLinkId}`}
      transferLinkId={transferLinkId} receive={receive} refreshUsers={refreshUsers} />
  );
}

function TransferLinkScreen({ transferLinkId, receive, refreshUsers }) {
  const [link, setLink] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [actionError, setActionError] = useState('');
  const [retry, setRetry] = useState(0);
  const [busy, setBusy] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const inFlight = useRef(false);
  const requestVersion = useRef(0);

  useEffect(() => {
    const controller = new AbortController();
    async function refresh() {
      if (inFlight.current) return;
      const version = ++requestVersion.current;
      try {
        const data = await getTransferLink(transferLinkId, { receive, signal: controller.signal });
        if (controller.signal.aborted || version !== requestVersion.current) return;
        setLink(data);
        setLoadError('');
      } catch (error) {
        if (!controller.signal.aborted && version === requestVersion.current) setLoadError(error.message);
      }
    }
    refresh();
    const timer = setInterval(() => { if (!document.hidden) refresh(); }, 5000);
    window.addEventListener('focus', refresh);
    return () => {
      controller.abort();
      clearInterval(timer);
      window.removeEventListener('focus', refresh);
    };
  }, [transferLinkId, receive, retry]);

  async function handleAction() {
    if (inFlight.current || link?.status !== 'pending') return;
    inFlight.current = true;
    requestVersion.current += 1;
    setBusy(true);
    setActionError('');
    try {
      const action = receive ? receiveTransferLink : cancelTransferLink;
      setLink(await action(transferLinkId));
      setLoadError('');
      setConfirmCancel(false);
      refreshUsers().catch(() => {});
    } catch (error) {
      setActionError(error.message);
      setRetry(version => version + 1);
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  const pending = link?.status === 'pending';
  return (
    <main className="screen transfer-link">
      <header>
        {!receive && <Link to="/transfer-link" className="transfer-link-back">‹ 送金リンク作成</Link>}
        <h1>{receive ? '送金を受け取る' : '送金リンク'}</h1>
      </header>

      {link ? <TransferLinkCard link={link} /> :
        !loadError && <p role="status">送金リンクを確認しています…</p>}
      {loadError && (
        <section className="transfer-link-actions">
          <p className="transfer-link-error" role="alert">{loadError}</p>
          <button className="transfer-link-secondary" type="button" onClick={() => setRetry(version => version + 1)}>再取得</button>
        </section>
      )}

      {pending && !receive && (
        <>
          <TransferLinkShare url={getTransferReceiveUrl(transferLinkId)} />
          <section className="transfer-link-actions">
            {confirmCancel ? (
              <>
                <p className="transfer-link-note">取り消すと共有したリンクは無効になり、確保した金額は利用可能残高に戻ります。</p>
                <button className="transfer-link-secondary" type="button" onClick={handleAction} disabled={busy}>
                  {busy ? '取り消し中…' : '取り消しを確定'}
                </button>
                <button className="transfer-link-back" type="button" onClick={() => setConfirmCancel(false)} disabled={busy}>戻る</button>
              </>
            ) : (
              <button className="transfer-link-secondary" type="button" onClick={() => setConfirmCancel(true)}>リンクを取り消す</button>
            )}
          </section>
        </>
      )}

      {pending && receive && (link.isSender ? (
        <p className="transfer-link-note">自分で作成したリンクは受け取れません。</p>
      ) : (
        <button className="transfer-link-primary" type="button" onClick={handleAction} disabled={busy}>
          {busy ? '受け取り中…' : '受け取る'}
        </button>
      ))}
      {actionError && <p className="transfer-link-error" role="alert">{actionError}</p>}
      <Link to="/" className="transfer-link-secondary">ホームに戻る</Link>
    </main>
  );
}
