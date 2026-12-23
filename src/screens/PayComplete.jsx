import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useNavigationType, useParams } from 'react-router';
import { useUsers } from '../store/UsersContext.jsx';
import { getPaymentRequest } from '../store/paymentRequests.js';
import { playTransferCompleteSound } from '../store/transferCompleteSound.js';
import { formatYen } from '../utils.js';
import './PayComplete.css';

export default function Complete() {
  const navigate = useNavigate();
  const { requestId } = useParams();
  const { currentUser } = useUsers();
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const { state } = useLocation();
  const navigationType = useNavigationType();
  // 支払った直後だけ鳴らす(再読み込みや、URLを直接開いたときは鳴らさない)
  const shouldPlaySound = navigationType === 'REPLACE' && state?.playCompletionSound === true;
  const soundController = useRef(null);

  // 画面を離れたら、まだ鳴っていない音は鳴らさない
  useEffect(() => () => soundController.current?.abort(), []);

  // 送金完了(Complete.jsx)と同じく、チェックマークを描き始めた瞬間に鳴らす
  const handleCheckStart = () => {
    if (!shouldPlaySound) return;
    soundController.current = new AbortController();
    playTransferCompleteSound(soundController.current.signal).catch(() => {});
  };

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
            onAnimationStart={handleCheckStart}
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
