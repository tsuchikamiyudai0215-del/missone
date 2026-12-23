// 請求の履歴画面(ステップ9) URL: /request-history

import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { apiFetch } from '../store/session.js';
import { getRequestNotices } from '../store/paymentRequests.js';
import { useUsers } from '../store/UsersContext.jsx';
import { getSplits } from '../store/splits.js';
import SplitHistoryCard from '../components/SplitHistoryCard.jsx';
import RequestStatusCard from '../components/RequestStatusCard.jsx';
import './RequestHistory.css';

export default function RequestHistory() {
  const { currentUser } = useUsers();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const filter = ['reminder', 'expired'].includes(searchParams.get('notice')) ? searchParams.get('notice') : null;
  const [requests, setRequests] = useState([]);
  const [splits, setSplits] = useState([]);
  const [status, setStatus] = useState('loading');
  const [retry, setRetry] = useState(0);

  const accountNumber = currentUser?.accountNumber;

  useEffect(() => {
    if (!accountNumber) return;
    let active = true;
    setStatus('loading');

    const history = apiFetch(`/api/payment-requests?requesterAccountNumber=${encodeURIComponent(accountNumber)}`, {
      cache: 'no-store',
    })
      .then((response) => {
        if (!response.ok) throw new Error('請求情報を取得できませんでした。');
        return response.json();
      });
    const noticeIds = filter
      ? getRequestNotices(accountNumber, { includeSeen: true }).then(notices => new Set(notices.filter(n => n.kind === filter).map(n => n.paymentRequestId)))
      : Promise.resolve(null);
    // 通知から開いたときは、対象の請求だけを出す(割り勘は出さない)
    Promise.all([history, noticeIds, filter ? [] : getSplits()])
      .then(([payload, ids, splitRows]) => {
        if (!active) return;
        setSplits(splitRows);
        const rows = Array.isArray(payload?.paymentRequests) ? payload.paymentRequests : [];
        setRequests(ids ? rows.filter(row => ids.has(row.paymentRequestId) && !row.isReissued && row.status !== 'paid' &&
          (filter === 'expired' ? row.isExpired : row.isReminderDue)) : rows);
        setStatus('ready');
      })
      .catch(() => {
        if (active) setStatus('error');
      });

    return () => {
      active = false;
    };
  }, [accountNumber, retry, filter]);

  // 請求と割り勘を、まとめて新しい順に並べる
  const items = [
    ...requests.map((request) => ({ key: request.paymentRequestId, createdAt: request.createdAt, request })),
    ...splits.map((split) => ({ key: split.splitId, createdAt: split.createdAt, split })),
  ].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const handleSelect = (request) => {
    navigate(`/request-status/${encodeURIComponent(request.paymentRequestId)}`);
  };

  return (
    <main className="screen request-history">
      <header className="request-history-heading">
        <Link className="request-history-back" to="/">
          ‹ ホーム
        </Link>
        <h1>{filter === 'reminder' ? '未入金の請求' : filter === 'expired' ? '期限切れの請求' : '請求状況'}</h1>
        {filter && <Link className="request-history-back" to="/request-history">すべての請求履歴を表示</Link>}
      </header>

      {status === 'loading' && <p role="status">請求状況を読み込んでいます…</p>}

      {status === 'error' && (
        <div className="request-history-error">
          <p role="alert">請求状況を取得できませんでした。</p>
          <button
            type="button"
            className="request-history-retry"
            onClick={() => setRetry((value) => value + 1)}
          >
            再取得
          </button>
        </div>
      )}

      {status === 'ready' && items.length === 0 && (
        <p className="request-history-empty">{filter ? '対象の請求はありません。' : 'まだ発行した請求はありません。'}</p>
      )}

      {status === 'ready' && items.length > 0 && (
        <ul className="request-history-list">
          {items.map(({ key, request, split }) => (
            <li key={key}>
              {split ? (
                <SplitHistoryCard split={split} onSelect={() => navigate(`/split/${encodeURIComponent(split.splitId)}/status`)} />
              ) : (
                <RequestStatusCard request={request} onSelect={handleSelect} />
              )}
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
