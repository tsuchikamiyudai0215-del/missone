
import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router';
import TransferLinkCard, { TransferLinkShare } from '../components/TransferLinkCard.jsx';
import { useUsers } from '../store/UsersContext.jsx';
import {
  cancelTransferLink, getTransferLink, receiveTransferLink,
} from '../store/transferLinks.js';
import { formatYen } from '../utils.js';
import './TransferLink.css';

function getClosedNote(link, receive) {
  if (link.status === 'expired') {
    return receive && !link.isSender
      ? 'この送金リンクは有効期限（72時間）が切れています。送金者に再度リンクの作成を依頼してください。'
      : 'この送金リンクは有効期限（72時間）が切れています。送金額は利用可能残高に戻りました。';
  }
  if (link.status === 'cancelled') {
    return receive && !link.isSender
      ? 'この送金リンクは送金者により取り消されました。'
      : 'この送金リンクは取り消し済みです。送金額は利用可能残高に戻りました。';
  }
  if (link.status === 'received' && !link.isSender && !link.isRecipient) {
    return 'この送金リンクはすでに受け取り済みです。';
  }
  return '';
}

export default function TransferLinkDetails({ receive = false }) {
  const { transferLinkId } = useParams();
  const { currentUser, refreshUsers } = useUsers();

  return (
    <TransferLinkScreen
      key={`${currentUser.accountNumber}:${receive}:${transferLinkId}`}
      transferLinkId={transferLinkId}
      receive={receive}
      refreshUsers={refreshUsers}
    />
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
        const data = await getTransferLink(transferLinkId, {
          receive,
          signal: controller.signal
        });

        if (controller.signal.aborted || version !== requestVersion.current) return;

        setLink(data);
        setLoadError('');
      } catch (error) {
        if (!controller.signal.aborted && version === requestVersion.current) {
          setLoadError(error.message);
        }
      }
    }

    refresh();

    const timer = setInterval(() => {
      if (!document.hidden) refresh();
    }, 5000);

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
  const closedNote = link ? getClosedNote(link, receive) : '';

  return (
    <main className="screen transfer-link">
      <header>
        {!receive && (
          <Link to="/transfer-link" className="transfer-link-back">
            ‹ 送金リンク作成
          </Link>
        )}
        <h1>{receive ? '送金を受け取る' : '送金リンク'}</h1>
      </header>

      {link ? (
        <TransferLinkCard link={link} />
      ) : (
        !loadError && <p role="status">送金情報を取得しています…</p>
      )}

      {closedNote && (
        <p className="transfer-link-note" role="status">
          {closedNote}
        </p>
      )}

      {loadError && (
        <section className="transfer-link-actions">
          <p className="transfer-link-error" role="alert">
            {loadError}
          </p>
          <button
            className="transfer-link-secondary"
            type="button"
            onClick={() => setRetry(version => version + 1)}
          >
            再取得
          </button>
        </section>
      )}

      {pending && !receive && (
        <>
          <TransferLinkShare link={link} />

          <section className="transfer-link-actions">
            <button
              className="transfer-link-secondary"
              type="button"
              onClick={() => setConfirmCancel(true)}
              disabled={busy}
            >
              リンクを取り消す
            </button>
          </section>
        </>
      )}

      {pending && receive && (
        link.isSender ? (
          <p className="transfer-link-note">
            自分が作成した送金リンクは受け取れません。別のユーザーでリンクを開いてください。
          </p>
        ) : (
          <button
            className="transfer-link-primary"
            type="button"
            onClick={handleAction}
            disabled={busy}
          >
            {busy
              ? '受け取り情報を保存しています…'
              : `${formatYen(link.amount)} を受け取る`}
          </button>
        )
      )}

      {actionError && (
        <p className="transfer-link-error" role="alert">
          {actionError}
        </p>
      )}

      <Link to="/" className="transfer-link-secondary">
        ホームに戻る
      </Link>

      {/* 送金リンク取り消し確認ポップアップ */}
      {confirmCancel && (
        <div
          className="transfer-cancel-overlay"
          onClick={() => {
            if (!busy) setConfirmCancel(false);
          }}
        >
          <div
            className="transfer-cancel-dialog"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="transfer-cancel-title"
            aria-describedby="transfer-cancel-description"
            onClick={event => event.stopPropagation()}
          >
            <h2 id="transfer-cancel-title">
              送金リンクの取り消し
            </h2>

            <p id="transfer-cancel-description">
              本当に送金リンクを取り消しますか？
            </p>

            <p className="transfer-cancel-warning">
              取り消すと、共有済みのリンクは無効になります。
              送金額は利用可能残高に戻ります。
            </p>

            <div className="transfer-cancel-buttons">
              <button
                type="button"
                className="transfer-cancel-no"
                onClick={() => setConfirmCancel(false)}
                disabled={busy}
              >
                いいえ
              </button>

              <button
                type="button"
                className="transfer-cancel-yes"
                onClick={handleAction}
                disabled={busy}
              >
                {busy ? '取り消しています…' : 'はい、取り消す'}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
