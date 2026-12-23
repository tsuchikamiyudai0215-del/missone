import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { useUsers } from '../store/UsersContext.jsx';
import { getPaymentRequest, payPaymentRequest } from '../store/paymentRequests.js';
import { prepareTransferCompleteSound } from '../store/transferCompleteSound.js';
import UserIcon from '../components/UserIcon.jsx';
import './Pay.css';

function formatYen(amount) {
  return `¥${Number(amount).toLocaleString('ja-JP')}`;
}

function formatDateTime(value) {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString('ja-JP', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function maskAccount(accountNumber) {
  if (!accountNumber) return '-';
  if (accountNumber.length <= 4) return accountNumber;
  return `••••${accountNumber.slice(-4)}`;
}

export default function PayRequest() {
  const { requestId } = useParams();
  return <PayScreen key={requestId} paymentRequestId={requestId} />;
}

function PayScreen({ paymentRequestId }) {
  const navigate = useNavigate();
  const { currentUser, refreshUsers } = useUsers();
  const [confirmOpen, setConfirmOpen] = useState(false);

  const [requestData, setRequestData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const inFlight = useRef(false);

  useEffect(() => {
    if (!paymentRequestId) {
      setError('請求IDが指定されていません。リンクを確認してください。');
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    setLoading(true);
    setError(null);

    (async () => {
      try {
        const request = await getPaymentRequest(paymentRequestId, controller.signal);
        if (!controller.signal.aborted) setRequestData(request);
      } catch (err) {
        if (controller.signal.aborted) return;
        setError(
          err instanceof Error ? err.message : '請求情報の読み込みに失敗しました。'
        );
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    })();

    return () => controller.abort();
  }, [paymentRequestId]);

  // 期限を過ぎたら、リンク無効の画面へ移動する(開いたまま期限が来たときも)
  const waitMs = !requestData || requestData.paidAt ? null : requestData.isExpired ? 0 : requestData.expiresInMs + 500;
  useEffect(() => {
    if (waitMs === null || submitting) return;
    const timer = setTimeout(() => {
      navigate(`/pay/${encodeURIComponent(paymentRequestId)}/expired`, { replace: true });
    }, waitMs);
    return () => clearTimeout(timer);
  }, [waitMs, submitting, navigate, paymentRequestId]);

  const isPaid = Boolean(
    requestData &&
      (requestData.paidAt ||
        requestData.payerAccountNumber ||
        requestData.transferId != null)
  );
  const expiresAt =
    requestData?.expiresAt ??
    (requestData?.createdAt && Number.isFinite(Date.parse(requestData.createdAt))
      ? new Date(Date.parse(requestData.createdAt) + 72 * 60 * 60 * 1000).toISOString()
      : null);
  const isExpired = Boolean(
    requestData &&
      !isPaid &&
      (requestData.status === 'expired' ||
        requestData.isExpired ||
        (expiresAt && Date.now() >= Date.parse(expiresAt)))
  );

  const isOwnRequest = currentUser?.accountNumber === requestData?.requesterAccountNumber;
  const availableBalance = currentUser?.availableBalance ?? currentUser?.balance;
  const balanceError = !Number.isSafeInteger(availableBalance) ? '残高を確認できません。' :
    requestData && requestData.amount > availableBalance ? '残高が不足しています。' : '';

  // 「支払う」を押したとき：確認画面を表示するだけ
const handlePay = () => {
  if (
    !requestData ||
    inFlight.current ||
    isPaid ||
    isExpired ||
    isOwnRequest ||
    balanceError ||
    submitting
  ) {
    return;
  }

  const effectivePayerAccount = currentUser?.accountNumber;

  if (!effectivePayerAccount) {
    setError('支払元の口座情報が確認できません。ログイン状態を確認してください。');
    return;
  }

  setError(null);
  setConfirmOpen(true);
};

// 「はい」を押したとき：実際の支払い処理
const confirmPay = async () => {
  if (
    !requestData ||
    inFlight.current ||
    isPaid ||
    isExpired ||
    isOwnRequest ||
    balanceError ||
    submitting
  ) {
    return;
  }

  const effectivePayerAccount = currentUser?.accountNumber;

  if (!effectivePayerAccount) {
    setConfirmOpen(false);
    setError('支払元の口座情報が確認できません。ログイン状態を確認してください。');
    return;
  }

  setConfirmOpen(false);
  inFlight.current = true;
  setSubmitting(true);
  setError(null);

  // 完了画面で鳴らす音を、ボタンを押したこの瞬間に準備する(後からだとブラウザに止められる)
  prepareTransferCompleteSound();

  try {
    const saved = await payPaymentRequest(
      paymentRequestId,
      effectivePayerAccount
    );

    refreshUsers().catch(() => {});

    navigate(
      `/pay/${encodeURIComponent(saved.paymentRequestId)}/complete`,
      { state: { playCompletionSound: true }, replace: true }
    );
  } catch (err) {
    setError(
      err instanceof Error ? err.message : '支払い処理に失敗しました。'
    );

    refreshUsers().catch(() => {});

    // DBの最新状態を再取得
    try {
      const latest = await getPaymentRequest(paymentRequestId);
      setRequestData(latest);

      if (
        latest.paidAt &&
        latest.transferId != null &&
        latest.payerAccountNumber === effectivePayerAccount
      ) {
        navigate(
          `/pay/${encodeURIComponent(paymentRequestId)}/complete`,
          { state: { playCompletionSound: true }, replace: true }
        );
      }
    } catch {
      // 元のエラーを残す
    }
  } finally {
    inFlight.current = false;
    setSubmitting(false);
  }
};

// 「いいえ」を押したとき
const cancelPay = () => {
  setConfirmOpen(false);
};

  if (loading) {
    return (
      <main className="pay-page">
        <section className="pay-card" aria-busy="true">
          <div className="pay-skeleton pay-skeleton--sm" />
          <div className="pay-skeleton pay-skeleton--lg" />
          <div className="pay-skeleton" />
        </section>
      </main>
    );
  }

  if (error && !requestData) {
    return (
      <main className="pay-page">
        <section className="pay-card">
          <div className="pay-alert" role="alert">
            {error}
          </div>
          <button
            className="pay-btn"
            type="button"
            onClick={() => navigate('/', { replace: true })}
          >
            トップ画面に戻る
          </button>
        </section>
      </main>
    );
  }

  if (!requestData || requestData.isExpired) return null;

  const requesterDisplay =
    requestData.requester?.name ||
    `口座 ${maskAccount(requestData.requesterAccountNumber)}`;

  return (
    <main className="pay-page">
      <section className="pay-card">
        <div className="pay-top">
          <span className="pay-id">ID: {requestData.paymentRequestId}</span>
          <span className={`pay-badge ${isPaid ? 'is-paid' : isExpired ? 'is-expired' : ''}`}>
            {isPaid ? '支払い済み' : isExpired ? '期限切れ' : '未払い'}
          </span>
        </div>

        <header className="pay-requester">
          <div className="pay-avatar" aria-hidden="true">
            <UserIcon user={requestData.requester} />
          </div>
          <p className="pay-label">請求元</p>
          <h1 className="pay-name">{requesterDisplay}</h1>
          <p className="pay-sub">
            口座番号: {maskAccount(requestData.requesterAccountNumber)}
          </p>
        </header>

        <div className="pay-amount-box">
          <p className="pay-amount-label">請求金額</p>
          <p className="pay-amount">{formatYen(requestData.amount)}</p>
        </div>

        <div className="pay-message-box">
          <p className="pay-message-title">メッセージ</p>
          <p className="pay-message">
            {requestData.message || 'メッセージはありません'}
          </p>
        </div>

        <dl className="pay-meta">
          <div className="pay-meta-row">
            <dt>支払元</dt>
            <dd>{currentUser?.name}</dd>
          </div>
          <div className="pay-meta-row">
            <dt>利用可能残高</dt>
            <dd>{formatYen(availableBalance ?? 0)}</dd>
          </div>
          <div className="pay-meta-row">
            <dt>請求作成日時</dt>
            <dd>{formatDateTime(requestData.createdAt)}</dd>
          </div>
          {expiresAt && (
            <div className="pay-meta-row">
              <dt>有効期限</dt>
              <dd>{formatDateTime(expiresAt)}</dd>
            </div>
          )}
          {isPaid && (
            <div className="pay-meta-row">
              <dt>支払い日時</dt>
              <dd>{formatDateTime(requestData.paidAt)}</dd>
            </div>
          )}
        </dl>

        {(error || (!isPaid && !isExpired && (isOwnRequest || balanceError))) && (
          <div className="pay-alert" role="alert">
            {error || (isOwnRequest ? '自分の請求には支払えません。別のユーザーでリンクを開いてください。' : balanceError)}
          </div>
        )}

        {isPaid ? (
          <>
            <div className="pay-alert is-paid" role="status">
              この請求はすでに支払い済みです（送金ID: {requestData.transferId ?? '-'}）。
            </div>
            <button className="pay-btn" type="button" disabled>
              支払い済み
            </button>
          </>
        ) : isExpired ? (
          <>
            <div className="pay-alert" role="alert">
              この請求リンクは有効期限（72時間）が切れています。請求者に再発行を依頼してください。
            </div>
            <button className="pay-btn" type="button" disabled>
              期限切れ
            </button>
          </>
        ) : (
          <button
            className="pay-btn"
            type="button"
            disabled={submitting || isOwnRequest || Boolean(balanceError)}
            onClick={handlePay}
          >
            {submitting && <span className="pay-spinner" aria-hidden="true" />}
            {submitting
              ? '支払い情報を保存中...'
              : `${formatYen(requestData.amount)} を支払う`}
          </button>
        )}
        {/* 支払い確認ポップアップ */}
{confirmOpen && (
  <div
    className="pay-confirm-overlay"
    role="presentation"
    onClick={cancelPay}
  >
    <div
      className="pay-confirm-dialog"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="pay-confirm-title"
      aria-describedby="pay-confirm-description"
      onClick={e => e.stopPropagation()}
    >
      <h2 id="pay-confirm-title">
        支払い確認
      </h2>

      <p id="pay-confirm-description">
        本当に支払いますか？
      </p>

      <p className="pay-confirm-amount">
        {formatYen(requestData.amount)}
      </p>

      <div className="pay-confirm-buttons">
        <button
          type="button"
          className="pay-confirm-no"
          onClick={cancelPay}
        >
          いいえ
        </button>

        <button
          type="button"
          className="pay-confirm-yes"
          onClick={confirmPay}
          disabled={submitting}
        >
          はい
        </button>
      </div>
    </div>
  </div>
)}
      </section>
    </main>
  );
}
