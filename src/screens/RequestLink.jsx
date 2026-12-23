// 発行した請求リンクの画面(ステップ7) URL: /request/:requestId
import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router';
import { useUsers } from '../store/UsersContext.jsx';
import { getPaymentRequest, getPaymentLink } from '../store/paymentRequests.js';
import RequestLinkCard from '../components/RequestLinkCard.jsx';
import './RequestLink.css';

export default function RequestLink() {
  const { requestId } = useParams();
  return <RequestLinkScreen key={requestId} requestId={requestId} />;
}

function RequestLinkScreen({ requestId }) {
  const { getUserById } = useUsers();
  const location = useLocation();
  const [request, setRequest] = useState(null);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const reissued = Boolean(location.state?.reissued);
  const initialCopyStatus = reissued
    ? location.state?.copied
      ? '同じ内容で再発行し、リンクをコピーしました。'
      : '同じ内容で再発行しました。下のボタンからリンクをコピーしてください。'
    : '';

  useEffect(() => {
    const controller = new AbortController();
    getPaymentRequest(requestId, controller.signal).then(data => {
      if (!controller.signal.aborted) setRequest(data);
    }).catch(err => {
      if (!controller.signal.aborted) setError(err.message || '請求情報を取得できませんでした。');
    });
    return () => controller.abort();
  }, [requestId, retry]);

  const requester = request && getUserById(request.requesterAccountNumber);
  return (
    <main className="screen request-link">
      <h1>請求リンク</h1>
      {request ? <RequestLinkCard request={request} requesterName={requester?.name || '確認できません'}
        link={getPaymentLink(request.paymentRequestId)} reissued={reissued}
        initialCopyStatus={initialCopyStatus} /> :
        <section className="request-link-loading">
          <p role={error ? 'alert' : 'status'}>{error || '請求情報を読み込んでいます…'}</p>
          {error && <button type="button" className="request-link-back" onClick={() => {
            setError('');
            setRetry(value => value + 1);
          }}>再取得</button>}
        </section>}
      <Link to="/" className="request-link-back">ホームに戻る</Link>
    </main>
  );
}
