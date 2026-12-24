import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { getRequestNotices, markNoticeSeen } from '../store/paymentRequests.js';
import { claimFirstNoticeHome } from '../store/session.js';
import './RequestNotifications.css';

const KINDS = ['reminder', 'expired'];
const noticeKey = ({ kind, paymentRequestId }) => `${kind}:${paymentRequestId}`;
const titleFor = (kind) => kind === 'expired' ? '請求リンクの期限切れ' : '未入金のお知らせ';
function messageFor(kind, count) {
  return kind === 'expired'
    ? `有効期限が切れた請求が${count}件あります。`
    : `入金が確認できていない請求が${count}件あります。`;
}

export default function RequestNotifications({ accountNumber }) {
  const navigate = useNavigate();
  const [notices, setNotices] = useState([]);
  const [popupKeys, setPopupKeys] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [loadError, setLoadError] = useState(false);
  const inFlight = useRef(false);
  const refreshRef = useRef(null);
  const dialogRef = useRef(null);
  const popupNotices = notices.filter(notice => !notice.seen && popupKeys.includes(noticeKey(notice)));
  const hasPopup = popupNotices.length > 0;

  useEffect(() => {
    if (!accountNumber) return undefined;
    let active = true;
    let sequence = 0;
    async function refresh(force = false) {
      if (!active || (inFlight.current && !force)) return;
      const version = ++sequence;
      try {
        const next = await getRequestNotices(accountNumber, { includeSeen: true });
        if (!Array.isArray(next)) throw new Error('invalid notices');
        if (!active || version !== sequence || (inFlight.current && !force)) return;
        setNotices(next);
        setLoadError(false);
        if (claimFirstNoticeHome()) setPopupKeys(next.filter(n => !n.seen).map(noticeKey));
      } catch {
        if (active && version === sequence) setLoadError(true);
      }
    }
    refreshRef.current = refresh;
    refresh();
    const onFocus = () => { if (!document.hidden) refresh(); };
    const timer = setInterval(onFocus, 5000);
    window.addEventListener('focus', onFocus);
    return () => {
      active = false;
      clearInterval(timer);
      window.removeEventListener('focus', onFocus);
      refreshRef.current = null;
    };
  }, [accountNumber]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (hasPopup && dialog && !dialog.open) dialog.showModal();
    if (!hasPopup && dialog?.open) dialog.close();
  }, [hasPopup]);

  async function acknowledge(items, { hide = false, go = false } = {}) {
    if (!items.length || inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError('');
    try {
      const results = await Promise.allSettled(items.map(item => markNoticeSeen(item, accountNumber, { hide })));
      const failed = results.some(result => result.status === 'rejected');
      // 部分的に失敗したときも、成功した請求だけを反映する。
      const succeeded = new Set(items.filter((_, index) => results[index].status === 'fulfilled').map(noticeKey));
      setNotices(current => current.flatMap(n => !succeeded.has(noticeKey(n)) ? [n] : hide ? [] : [{ ...n, seen: true }]));
      setPopupKeys(keys => keys.filter(key => !succeeded.has(key)));
      await refreshRef.current?.(true);
      if (failed) {
        setError('お知らせを更新できませんでした。もう一度お試しください。');
        return;
      }
      if (go) {
        navigate(items.length === 1
          ? `/request-status/${encodeURIComponent(items[0].paymentRequestId)}`
          : `/request-history?notice=${items[0].kind}`);
      }
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  return (
    <section className="request-notifications" aria-label="請求のお知らせ">
      {KINDS.map(kind => {
        const items = notices.filter(notice => notice.kind === kind);
        if (!items.length) return null;
        return (
          <div key={kind} className={`request-notifications-banner request-notifications-${kind}`}>
            <button type="button" className="request-notifications-open" aria-label={`${messageFor(kind, items.length)} 詳細を確認`} disabled={busy} onClick={() => acknowledge(items, { go: true })}>
              {/* 文字の「!」や「›」は上下にずれるので、図形で描く */}
              <svg className="request-notifications-symbol" aria-hidden="true" viewBox="0 0 22 22" width="22" height="22" fill="none" stroke="currentColor" strokeLinecap="round">
                <circle cx="11" cy="11" r="10.2" strokeWidth="1.5" />
                <path d="M11 6.25v6M11 15.75v.01" strokeWidth="2" />
              </svg>
              <span className="request-notifications-content">
                <strong>{kind === 'expired' ? '期限切れ' : '未入金'} {items.length}件</strong>
                <span>{kind === 'expired' ? '請求リンクの有効期限切れ' : '入金が確認できていません'}</span>
              </span>
              <svg className="request-notifications-chevron" aria-hidden="true" viewBox="0 0 8 12" width="8" height="12" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M2 2l4 4-4 4" />
              </svg>
            </button>
            <button type="button" className="request-notifications-hide" aria-label={`${titleFor(kind)}・現在の${items.length}件を次回から表示しない`} disabled={busy} onClick={() => acknowledge(items, { hide: true })}>次回から表示しない</button>
          </div>
        );
      })}
      {loadError && <p className="request-notifications-error" role="status">お知らせを取得できませんでした。自動で再取得します。</p>}
      {!hasPopup && error && <p className="request-notifications-error" role="alert">{error}</p>}

      <dialog ref={dialogRef} className="request-notifications-dialog" aria-labelledby="request-notifications-title" onCancel={event => { event.preventDefault(); acknowledge(popupNotices); }}>
        <h2 id="request-notifications-title">請求に関するお知らせ</h2>
        {KINDS.map(kind => {
          const items = popupNotices.filter(notice => notice.kind === kind);
          if (!items.length) return null;
          return (
            <div key={kind} className={`request-notifications-popup-group request-notifications-${kind}`}>
              <strong>{titleFor(kind)}</strong>
              <p>{messageFor(kind, items.length)}</p>
              <button type="button" disabled={busy} onClick={() => acknowledge(items, { go: true })}>詳細を確認 ›</button>
            </div>
          );
        })}
        {error && <p className="request-notifications-error" role="alert">{error}</p>}
        <button type="button" className="request-notifications-close" disabled={busy} onClick={() => acknowledge(popupNotices)}>閉じる</button>
      </dialog>
    </section>
  );
}
