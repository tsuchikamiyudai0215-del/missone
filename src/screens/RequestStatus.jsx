// 請求 1 件の支払い状況の画面(ステップ9・10) URL: /request-status/請求の番号

import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { apiFetch } from '../store/session.js';
import { getShareText, reissuePaymentRequest } from '../store/paymentRequests.js';
import RequestStatusCard, { copyText } from '../components/RequestStatusCard.jsx';
import PreviousRequests from '../components/PreviousRequests.jsx';
import './RequestStatus.css';

export default function RequestStatus() {
  const { requestId } = useParams();
  const navigate = useNavigate();
  const [request, setRequest] = useState(null);
  const [status, setStatus] = useState('loading');
  const [retry, setRetry] = useState(0);
  const [reissuing, setReissuing] = useState(false);
  const [reissueError, setReissueError] = useState('');
  const inFlight = useRef(false);

  useEffect(() => {
    if (!requestId) {
      setStatus('not_found');
      return;
    }
    let active = true;
    setStatus('loading');
    setReissueError('');

    apiFetch(`/api/payment-requests/${encodeURIComponent(requestId)}`, {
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

  async function handleReissue() {
    if (!request || inFlight.current || request.reissuedAs || request.reissuedToId) return;
    inFlight.current = true;
    setReissuing(true);
    setReissueError('');
    try {
      const created = await reissuePaymentRequest(
        request.paymentRequestId,
        request.requesterAccountNumber,
      );
      const copied = await copyText(getShareText(created));
      navigate(`/request/${encodeURIComponent(created.paymentRequestId)}`, {
        state: { reissued: true, copied },
        replace: true,
      });
    } catch (error) {
      setReissueError(
        error instanceof Error ? error.message : '請求リンクの再発行に失敗しました。',
      );
      // 別タブ等で先に再発行済みだった場合に最新状態へ同期する
      try {
        const res = await apiFetch(`/api/payment-requests/${encodeURIComponent(request.paymentRequestId)}`, {
          cache: 'no-store',
        });
        if (res.ok) {
          const payload = await res.json();
          if (payload?.paymentRequest) setRequest(payload.paymentRequest);
        }
      } catch {
        // 元のエラー表示を維持
      }
    } finally {
      inFlight.current = false;
      setReissuing(false);
    }
  }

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
        <RequestStatusCard
          request={request}
          showDetail
          onReissue={handleReissue}
          reissuing={reissuing}
          reissueError={reissueError}
        />
      )}
      {status === 'ready' && request && (
        <PreviousRequests requests={request.previousRequests} />
      )}
    </main>
  );
}
