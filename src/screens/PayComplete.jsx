import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { useUsers } from '../store/UsersContext.jsx';
import { getPaymentRequest } from '../store/paymentRequests.js';
import { formatYen } from '../utils.js';
import './PayComplete.css';

export default function Complete() {
  const navigate = useNavigate();
  const { requestId } = useParams();
  const { currentUser } = useUsers();
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    setResult(null);
    setError('');
    getPaymentRequest(requestId, controller.signal).then(request => {
      if (controller.signal.aborted) return;
      if (!request.paidAt || !Number.isSafeInteger(request.transferId) || request.payerAccountNumber !== currentUser?.accountNumber) {
        setError('このユーザーの支払い完了を確認できません。');
        return;
      }
      setResult(request);
    }).catch(err => {
      if (!controller.signal.aborted) setError(err.message);
    });
    return () => controller.abort();
  }, [requestId, currentUser?.accountNumber]);

  const handleBackHome = () => {
    navigate('/', { replace: true });
  };

  if (!result) return (
    <main className="complete-screen pay-complete-screen">
      <p role={error ? 'alert' : 'status'}>{error || '支払い結果を確認しています…'}</p>
      {error && <button className="btn-secondary" onClick={() => navigate(`/pay/${encodeURIComponent(requestId)}`, { replace: true })}>支払い画面に戻る</button>}
    </main>
  );

  return (
    <main className="complete-screen pay-complete-screen" aria-labelledby="complete-heading">
      <div className="check-circle" aria-hidden="true">
        <svg viewBox="0 0 80 80" width="84" height="84">
          <circle
            cx="40"
            cy="40"
            r="36"
            fill="none"
            stroke="#16a34a"
            strokeWidth="5"
          />
          <path
            className="check-path"
            d="M24 41l11 11 22-24"
            fill="none"
            stroke="#16a34a"
            strokeWidth="6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>

      <h1 id="complete-heading" className="complete-text">
        支払いが完了しました
      </h1>

      <p>{result.requester?.name} さんへ {formatYen(result.amount)}</p>

      <button className="btn-secondary" type="button" onClick={handleBackHome}>
        トップ画面に戻る
      </button>
    </main>
  );
}
