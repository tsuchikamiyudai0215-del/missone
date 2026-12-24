
// 送金画面 (STEP4・5・6)
// DBの残高を取得して入力時に検証し、送金確定時にはサーバーが再検証する。

import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useUsers } from '../store/UsersContext.jsx';
import { prepareTransferCompleteSound } from '../store/transferCompleteSound.js';
import { validateAmount } from '../utils.js';
import RecipientHeader from '../components/RecipientHeader.jsx';
import TransferLimit from '../components/TransferLimit.jsx';
import AmountInput from '../components/AmountInput.jsx';
import MessageInput from '../components/MessageInput.jsx';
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
      () => {
        if (active) setStatus('ready');
      },
      () => {
        if (active) setStatus('error');
      },
    );

    return () => {
      active = false;
    };
  }, [refreshUsers, retry]);

  if (status !== 'ready') {
    return (
      <main className="screen transfer">
        <h1>送金</h1>

        <p role={status === 'error' ? 'alert' : 'status'}>
          {status === 'error'
            ? '最新の残高を取得できません。'
            : '最新の残高を読み込んでいます…'}
        </p>

        {status === 'error' && (
          <button
            type="button"
            className="transfer-retry"
            onClick={() => {
              setStatus('loading');
              setRetry(value => value + 1);
            }}
          >
            再取得
          </button>
        )}

        <Link className="transfer-back" to="/recipients">
          送金先一覧に戻る
        </Link>
      </main>
    );
  }

  const recipient = getUserById(userId);
  const availableBalance = currentUser?.availableBalance ?? currentUser?.balance;

  if (
    !currentUser ||
    !Number.isSafeInteger(availableBalance) ||
    availableBalance < 0 ||
    !recipient ||
    recipient.accountNumber === currentUser.accountNumber
  ) {
    return (
      <main className="screen transfer">
        <h1>送金</h1>

        <p role="alert">
          送金先または残高を確認できません。
        </p>

        <Link className="transfer-back" to="/recipients">
          送金先を選び直す
        </Link>
      </main>
    );
  }

  return (
    <TransferForm
      recipient={recipient}
      balance={availableBalance}
    />
  );
}

function TransferForm({ recipient, balance }) {
  const { transfer, refreshUsers } = useUsers();

  const [amount, setAmount] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [balanceReady, setBalanceReady] = useState(true);
  const [popup, setPopup] = useState('');

  // 送金の二重実行を防止
  const inFlight = useRef(false);

  const navigate = useNavigate();

  // 金額の検証
  const { amount: validAmount, error } =
    validateAmount(amount, balance);

  const disabled =
    validAmount === null ||
    sending ||
    refreshing ||
    !balanceReady;

  // 最新残高を再取得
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

  // 送信ボタンを押したとき
  // ここでは送金せず、確認ポップアップだけ表示する
  function handleTransfer() {
    if (inFlight.current || disabled) return;

    const result = validateAmount(amount, balance);

    if (result.amount === null) return;

    setPopup('');
    setConfirmOpen(true);
  }

  // 確認ポップアップの「はい」を押したとき
  async function confirmTransfer() {
    if (inFlight.current || disabled) return;

    const result = validateAmount(amount, balance);

    if (result.amount === null) return;

    const trimmedMessage = message.trim();

    // 確認画面を閉じて送金処理開始
    setConfirmOpen(false);

    inFlight.current = true;
    setSending(true);

    prepareTransferCompleteSound();

    try {
      await transfer(
        recipient.accountNumber,
        result.amount,
        trimmedMessage
      );

      // API成功時だけ送金完了画面へ移動
      navigate('/complete', {
        state: {
          to: recipient.id,
          toAccountNumber: recipient.accountNumber,
          amount: result.amount,
          playCompletionSound: true,
          message: trimmedMessage,
        },
        replace: true,
      });

    } catch (error) {
      // 失敗時は入力内容を保持して残高を再取得
      const refreshed = await refreshBalance();

      setPopup(
        (error.message || '送金できませんでした。') +
        (refreshed
          ? ''
          : ' 最新残高の再取得にも失敗しました。')
      );

    } finally {
      setSending(false);
      inFlight.current = false;
    }
  }

  // 確認ポップアップの「いいえ」
  function cancelTransfer() {
    setConfirmOpen(false);
  }

  // 確認ポップアップの表示状態
  const [confirmOpen, setConfirmOpen] = useState(false);

  return (
    <main className="screen transfer">

      <header className="transfer-heading">
        <Link className="transfer-back" to="/recipients">
          ‹ 送金先一覧
        </Link>

        <h1>送金</h1>
      </header>

      <div className="transfer-form">

        <RecipientHeader user={recipient} />

        {balanceReady ? (
          <TransferLimit balance={balance} />
        ) : (
          <p role="status">
            {refreshing
              ? '最新の残高を読み込んでいます…'
              : '最新の残高を確認できません。'}
          </p>
        )}

        {!balanceReady && !refreshing && (
          <button
            type="button"
            className="transfer-retry"
            onClick={refreshBalance}
          >
            残高を再取得
          </button>
        )}

        <AmountInput
          value={amount}
          onChange={setAmount}
          error={balanceReady ? error : ''}
          disabled={sending || refreshing}
        />

        <MessageInput
          value={message}
          onChange={setMessage}
          disabled={sending || refreshing}
          maxLength={100}
        />

        <TransferButton
          disabled={disabled}
          onClick={handleTransfer}
        />

        {sending && (
          <p role="status">
            送金しています…
          </p>
        )}

      </div>


      {/* 送金確認ポップアップ */}
      {confirmOpen && (
        <div
          className="transfer-confirm-overlay"
          role="presentation"
          onClick={cancelTransfer}
        >
          <div
            className="transfer-confirm-dialog"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="transfer-confirm-title"
            aria-describedby="transfer-confirm-description"
            onClick={e => e.stopPropagation()}
          >
            <h2 id="transfer-confirm-title">
              送金確認
            </h2>

            <p id="transfer-confirm-description">
              本当に送金しますか？
            </p>

            <div className="transfer-confirm-buttons">
              <button
                type="button"
                className="transfer-confirm-no"
                onClick={cancelTransfer}
              >
                いいえ
              </button>

              <button
                type="button"
                className="transfer-confirm-yes"
                onClick={confirmTransfer}
                disabled={sending}
              >
                はい
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 送金エラーポップアップ */}
      {popup && (
        <TransferErrorDialog
          message={popup}
          onClose={() => setPopup('')}
        />
      )}

    </main>
  );
}
