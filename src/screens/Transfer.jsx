// 送金画面 (STEP4・5・6)。
// DBの残高を取得して入力時に検証し、送金確定時にはサーバーが再検証する。
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useUsers } from '../store/UsersContext.jsx';
import { validateAmount } from '../utils.js';
import RecipientHeader from '../components/RecipientHeader.jsx';
import TransferLimit from '../components/TransferLimit.jsx';
import AmountInput from '../components/AmountInput.jsx';
import MessageInput from '../components/MessageInput.jsx'; // 追加
import TransferButton from '../components/TransferButton.jsx';
import TransferErrorDialog from '../components/TransferErrorDialog.jsx';
import './Transfer.css';

export default function Transfer() {
  const { userId } = useParams();
  return <TransferScreen key={userId} userId={userId} />;
}

function TransferScreen({ userId }) {
  const { currentUser, getUserById, refreshUsers } = useUsers();
  const [status, setStatus] = useState('loading');
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let active = true;
    refreshUsers().then(
      () => { if (active) setStatus('ready'); },
      () => { if (active) setStatus('error'); },
    );
    return () => { active = false; };
  }, [refreshUsers, retry]);

  if (status !== 'ready') {
    return (
      <main className="screen transfer">
        <h1>送金</h1>
        <p role={status === 'error' ? 'alert' : 'status'}>
          {status === 'error' ? '最新の残高を取得できません。' : '最新の残高を取得しています…'}
        </p>
        {status === 'error' && <button type="button" className="transfer-retry" onClick={() => {
          setStatus('loading');
          setRetry(value => value + 1);
        }}>再取得</button>}
        <Link className="transfer-back" to="/recipients">送金先一覧に戻る</Link>
      </main>
    );
  }

  const recipient = getUserById(userId);
  if (!currentUser || !Number.isSafeInteger(currentUser.balance) || currentUser.balance < 0 ||
      !recipient || recipient.accountNumber === currentUser.accountNumber) {
    return (
      <main className="screen transfer">
        <h1>送金</h1>
        <p role="alert">送金先または残高を確認できません。</p>
        <Link className="transfer-back" to="/recipients">送金先を選び直す</Link>
      </main>
    );
  }

  return <TransferForm recipient={recipient} balance={currentUser.balance} />;
}

function TransferForm({ recipient, balance }) {
  const { transfer, refreshUsers } = useUsers();
  const [amount, setAmount] = useState('');
  const [message, setMessage] = useState(''); // 追加
  const [sending, setSending] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [balanceReady, setBalanceReady] = useState(true);
  const [uncertain, setUncertain] = useState(false);
  const [popup, setPopup] = useState('');
  const inFlight = useRef(false);
  const navigate = useNavigate();
  const { amount: validAmount, error } = validateAmount(amount, balance);
  const disabled = validAmount === null || sending || refreshing || !balanceReady || uncertain;

  async function refreshBalance() {
    setRefreshing(true);
    setBalanceReady(false);
    try {
      await refreshUsers();
      setBalanceReady(true);
      return true;
    } catch {
      return false;
    } finally {
      setRefreshing(false);
    }
  }

  async function handleTransfer() {
    if (inFlight.current || disabled) return;
    const result = validateAmount(amount, balance);
    if (result.amount === null) return;
    const trimmedMessage = message.trim(); // 追加
    inFlight.current = true;
    setSending(true);
    try {
      // DB保存を行うAPI呼び出し（UsersContext.jsx 側で message を body に含める）
      await transfer(recipient.accountNumber, result.amount, trimmedMessage); // 追加
      // APIが成功したときだけ送金完了画面へ移動する。
      navigate('/complete', { state: {
        to: recipient.id,
        toAccountNumber: recipient.accountNumber,
        amount: result.amount,
        message: trimmedMessage, // 追加
      }, replace: true });
    } catch (error) {
      if (error.uncertain) setUncertain(true);
      // 送金画面にとどまり、入力金額・メッセージを保持したままDBの最新残高を取得する。
      const refreshed = await refreshBalance();
      setPopup((error.message || '送金できませんでした。') +
        (refreshed ? '' : ' 最新残高の再取得にも失敗しました。'));
    } finally {
      setSending(false);
      inFlight.current = false;
    }
  }

  return (
    <main className="screen transfer">
      <header className="transfer-heading">
        <Link className="transfer-back" to="/recipients">‹ 送金先一覧</Link>
        <h1>送金</h1>
      </header>
      <div className="transfer-form">
        <RecipientHeader user={recipient} />
        {balanceReady ? <TransferLimit balance={balance} /> :
          <p role="status">{refreshing ? '最新の残高を取得しています…' : '最新の残高を確認できません。'}</p>}
        {!balanceReady && !refreshing && <button type="button" className="transfer-retry"
          onClick={refreshBalance}>残高を再取得</button>}
        <AmountInput value={amount} onChange={setAmount} error={balanceReady ? error : ''} disabled={sending || refreshing} />
        <MessageInput
          value={message}
          onChange={setMessage}
          disabled={sending || refreshing}
          maxLength={100}
        /> {/* 追加 */}
        <TransferButton disabled={disabled} onClick={handleTransfer} />
        {sending && <p role="status">送金処理中…</p>}
        {uncertain && <p role="alert">送金結果が未確認です。取引状況を確認してください。</p>}
      </div>
      {popup && <TransferErrorDialog message={popup} onClose={() => setPopup('')} />}
    </main>
  );
}