// 請求 1 件の支払い状況の画面(ステップ9) URL: /request-status/請求の番号

import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import RequestStatusCard from '../components/RequestStatusCard.jsx';
import './RequestStatus.css';

export default function RequestStatus() {
  const { requestId } = useParams();
  const [request, setRequest] = useState(null);
  const [status, setStatus] = useState('loading');
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    if (!requestId) {
      setStatus('not_found');
      return;
    }
    let active = true;
    setStatus('loading');

    fetch(`/api/payment-requests/${encodeURIComponent(requestId)}`, {
      cache: 'no-store',
    })
      .then(async (response) => {
        if (response.status === 404) return { notFound: true };
        if (!response.ok) throw new Error('請求情報を取得できませんでした。');
        return response.json();
      })
      .then((payload) => {
        if (!active) return;
        if (payload?.notFound || !payload?.paymentRequest) {
          setRequest(null);
          setStatus('not_found');
          return;
        }
        setRequest(payload.paymentRequest);
        setStatus('ready');
      })
      .catch(() => {
        if (active) setStatus('error');
      });

    return () => {
      active = false;
    };
  }, [requestId, retry]);

  return (
    <main className="screen request-status">
      <header className="request-status-heading">
        <Link className="request-status-back" to="/request-history">
          ‹ 請求状況一覧
        </Link>
        <h1>支払い状況</h1>
      </header>

      {status === 'loading' && <p role="status">支払い状況を読み込んでいます…</p>}

      {status === 'not_found' && (
        <p role="alert" className="request-status-message">
          指定された請求が見つかりません。
        </p>
      )}

      {status === 'error' && (
        <div className="request-status-error">
          <p role="alert">支払い状況を取得できませんでした。</p>
          <button
            type="button"
            className="request-status-retry"
            onClick={() => setRetry((value) => value + 1)}
          >
            再取得
          </button>
        </div>
      )}

      {status === 'ready' && request && (
        <RequestStatusCard request={request} showDetail />
      )}
    </main>
  );
}
