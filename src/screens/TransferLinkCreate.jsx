import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import TransferLinkCreateForm from '../components/TransferLinkCreateForm.jsx';
import { useUsers } from '../store/UsersContext.jsx';
import { createTransferLink, listTransferLinks, transferLinkStatus } from '../store/transferLinks.js';
import { formatYen, validateAmount } from '../utils.js';
import './TransferLink.css';

export default function TransferLinkCreate() {
  const navigate = useNavigate();
  const { currentUser, refreshUsers } = useUsers();
  const [amount, setAmount] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [links, setLinks] = useState([]);
  const [listError, setListError] = useState('');
  const [listVersion, setListVersion] = useState(0);
  const inFlight = useRef(false);
  const accountNumber = currentUser.accountNumber;
  const availableBalance = currentUser.availableBalance ?? currentUser.balance;
  const { amount: reservedAmount, error: amountError } = validateAmount(amount, availableBalance);

  useEffect(() => {
    const controller = new AbortController();
    listTransferLinks(controller.signal).then(data => {
      if (controller.signal.aborted) return;
      setLinks(data);
      setListError('');
    }).catch(() => {
      if (!controller.signal.aborted) setListError('作成したリンクを取得できませんでした。');
    });
    return () => controller.abort();
  }, [accountNumber, listVersion]);

  async function handleSubmit(event) {
    event.preventDefault();
    if (inFlight.current || reservedAmount === null) return;
    inFlight.current = true;
    setSubmitting(true);
    setError('');
    try {
      const link = await createTransferLink({ amount: reservedAmount, message: message.trim(), accountNumber });
      navigate('/transfer-link/' + encodeURIComponent(link.transferLinkId), { replace: true });
    } catch (err) {
      setError(err.message);
      setListVersion(version => version + 1);
      refreshUsers().catch(() => {});
    } finally {
      inFlight.current = false;
      setSubmitting(false);
    }
  }

  return (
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
      {(links.length > 0 || listError) && (
        <section className="transfer-link-history">
          <h2>作成したリンク</h2>
          {listError && (
            <>
              <p className="transfer-link-error" role="alert">{listError}</p>
              <button className="transfer-link-secondary" type="button" onClick={() => setListVersion(version => version + 1)}>再取得</button>
            </>
          )}
          <ul>
            {links.map(link => (
              <li key={link.transferLinkId}>
                <Link to={encodeURIComponent(link.transferLinkId)}>
                  <span>{formatYen(link.amount)}{link.message && `・${link.message}`}</span>
                  <span>{transferLinkStatus[link.status]}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
