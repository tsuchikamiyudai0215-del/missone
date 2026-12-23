// 請求の履歴画面(ステップ9) URL: /request-history

import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { apiFetch } from '../store/session.js';
import { useUsers } from '../store/UsersContext.jsx';
import RequestStatusCard from '../components/RequestStatusCard.jsx';
import './RequestHistory.css';

export default function RequestHistory() {
  const { currentUser } = useUsers();
  const navigate = useNavigate();
  const [requests, setRequests] = useState([]);
  const [status, setStatus] = useState('loading');
  const [retry, setRetry] = useState(0);

  const accountNumber = currentUser?.accountNumber;

  useEffect(() => {
    if (!accountNumber) return;
    let active = true;
    setStatus('loading');

    apiFetch(`/api/payment-requests?requesterAccountNumber=${encodeURIComponent(accountNumber)}`, {
      cache: 'no-store',
    })
      .then((response) => {
        if (!response.ok) throw new Error('請求情報を取得できませんでした。');
        return response.json();
      })
      .then((payload) => {
        if (!active) return;
        setRequests(Array.isArray(payload?.paymentRequests) ? payload.paymentRequests : []);
        setStatus('ready');
      })
      .catch(() => {
        if (active) setStatus('error');
      });

    return () => {
      active = false;
    };
  }, [accountNumber, retry]);

  const handleSelect = (request) => {
    navigate(`/request-status/${encodeURIComponent(request.paymentRequestId)}`);
  };

  return (
    <main className="screen request-history">
      <header className="request-history-heading">
        <Link className="request-history-back" to="/">
          ‹ ホーム
        </Link>
        <h1>請求状況</h1>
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

      {status === 'ready' && requests.length === 0 && (
        <p className="request-history-empty">まだ発行した請求はありません。</p>
      )}

      {status === 'ready' && requests.length > 0 && (
        <ul className="request-history-list">
          {requests.map((request) => (
            <li key={request.paymentRequestId}>
              <RequestStatusCard request={request} onSelect={handleSelect} />
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
