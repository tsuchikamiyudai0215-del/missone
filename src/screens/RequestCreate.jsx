// 請求を作る画面(ステップ7) URL: /request
import { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useUsers } from '../store/UsersContext.jsx';
import { createPaymentRequest } from '../store/paymentRequests.js';
import { validateAmount } from '../utils.js';
import RequestCreateForm from '../components/RequestCreateForm.jsx';
import './RequestCreate.css';

export default function RequestCreate() {
  const { currentUser } = useUsers();
  const navigate = useNavigate();
  const [amount, setAmount] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const inFlight = useRef(false);
  // 請求は引き落としではないので、自分の残高を上限にしない。
  const validated = validateAmount(amount, Number.MAX_SAFE_INTEGER);
  const disabled = validated.amount === null || !currentUser?.accountNumber || submitting;

  async function handleSubmit(event) {
    event.preventDefault();
    if (disabled || inFlight.current) return;
    inFlight.current = true;
    setSubmitting(true);
    setError('');
    try {
      const request = await createPaymentRequest({
        amount: validated.amount,
        message: message.trim(),
        requesterAccountNumber: currentUser.accountNumber,
      });
      navigate('/request/' + encodeURIComponent(request.paymentRequestId), { replace: true });
    } catch (err) {
      setError(err.message || '請求リンクを作成できませんでした。');
    } finally {
      inFlight.current = false;
      setSubmitting(false);
    }
  }

  return (
    <main className="screen request-create">
      <header className="request-create-heading">
        <Link to="/" className="request-create-back">‹ ホーム</Link>
        <h1>請求リンク作成</h1>
        <p>金額を入力して、相手に共有するリンクを作成します。</p>
      </header>
      {currentUser ? <RequestCreateForm user={currentUser} amount={amount} message={message}
        onAmountChange={value => { setAmount(value); setError(''); }}
        onMessageChange={value => { setMessage(value); setError(''); }}
        onSubmit={handleSubmit} amountError={validated.error} error={error}
        disabled={disabled} submitting={submitting} /> :
        <p role="alert">請求者を確認できません。</p>}
    </main>
  );
}
