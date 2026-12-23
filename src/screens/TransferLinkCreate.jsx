import { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import TransferLinkCreateForm from '../components/TransferLinkCreateForm.jsx';
import { useUsers } from '../store/UsersContext.jsx';
import { createTransferLink } from '../store/transferLinks.js';
import { formatYen, validateAmount } from '../utils.js';
import './Pay.css'; // 確認ポップアップの見た目は、請求・割り勘の支払いと同じものを使う
import './TransferLink.css';

export default function TransferLinkCreate() {
  const navigate = useNavigate();
  const { currentUser, refreshUsers } = useUsers();
  const [amount, setAmount] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const inFlight = useRef(false);
  const accountNumber = currentUser.accountNumber;
  const availableBalance = currentUser.availableBalance ?? currentUser.balance;
  const { amount: reservedAmount, error: amountError } = validateAmount(amount, availableBalance);

  // 「送金リンクを作成」を押したとき:確認画面を出すだけ
  function handleSubmit(event) {
    event.preventDefault();
    if (inFlight.current || reservedAmount === null) return;
    setError('');
    setConfirmOpen(true);
  }

  // 「はい」を押したとき:実際にリンクを作る
  async function handleConfirm() {
    setConfirmOpen(false);
    if (inFlight.current || reservedAmount === null) return;
    inFlight.current = true;
    setSubmitting(true);
    setError('');
    try {
      const link = await createTransferLink({ amount: reservedAmount, message: message.trim(), accountNumber });
      navigate('/transfer-link/' + encodeURIComponent(link.transferLinkId), { replace: true });
    } catch (err) {
      setError(err.message);
      refreshUsers().catch(() => {});
    } finally {
      inFlight.current = false;
      setSubmitting(false);
    }
  }

  return (
    <>
      <main className="screen transfer-link">
        <header>
          <Link to="/recipients" className="transfer-link-back">‹ 送金先一覧</Link>
          <h1>送金リンク作成</h1>
          <p className="transfer-link-note">金額を入力して、相手に共有するリンクを作成します。</p>
        </header>
        <TransferLinkCreateForm
          user={currentUser} amount={amount} message={message} availableBalance={availableBalance}
          reservedAmount={reservedAmount} amountError={amountError} error={error} submitting={submitting}
          onAmountChange={value => { setAmount(value); setError(''); }}
          onMessageChange={value => { setMessage(value); setError(''); }}
          onSubmit={handleSubmit}
        />
      </main>

      {/* 送金リンク作成の確認ポップアップ(画面用の余白の指定を受けないよう、main の外に置く) */}
      {confirmOpen && reservedAmount !== null && (
        <div className="pay-confirm-overlay" role="presentation" onClick={() => setConfirmOpen(false)}>
          <div className="pay-confirm-dialog" role="alertdialog" aria-modal="true"
            aria-labelledby="transfer-link-confirm-title" aria-describedby="transfer-link-confirm-description"
            onClick={event => event.stopPropagation()}>
            <h2 id="transfer-link-confirm-title">送金リンク作成確認</h2>
            <p id="transfer-link-confirm-description">本当に送金リンクを作成しますか？</p>
            <p className="pay-confirm-amount">{formatYen(reservedAmount)}</p>
            <div className="pay-confirm-buttons">
              <button type="button" className="pay-confirm-no" onClick={() => setConfirmOpen(false)}>いいえ</button>
              <button type="button" className="pay-confirm-yes" onClick={handleConfirm}>はい</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
