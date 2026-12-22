import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import './Pay.css';

const DEFAULT_API_BASE = '/api/payment-requests';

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

function createIdempotencyKey(paymentRequestId) {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `pay-${paymentRequestId}-${crypto.randomUUID()}`;
  }
  return `pay-${paymentRequestId}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function isPaymentRequestRecord(value) {
  if (!value || typeof value !== 'object') return false;
  return (
    typeof value.paymentRequestId === 'string' &&
    typeof value.amount === 'number' &&
    typeof value.requesterAccountNumber === 'string' &&
    typeof value.createdAt === 'string'
  );
}

export default function PayRequest({
  payerAccountNumber,
  completePath = '/complete',
  apiBase = DEFAULT_API_BASE,
}) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const normalizedApiBase = useMemo(() => {
    return (apiBase || DEFAULT_API_BASE).replace(/\/+$/, '');
  }, [apiBase]);

  const paymentRequestId = useMemo(() => {
    return (
      searchParams.get('paymentRequestId') ||
      searchParams.get('requestId') ||
      searchParams.get('id') ||
      ''
    ).trim();
  }, [searchParams]);

  const [requestData, setRequestData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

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
        const res = await fetch(
          `${normalizedApiBase}/${encodeURIComponent(paymentRequestId)}`,
          {
            method: 'GET',
            headers: { Accept: 'application/json' },
            credentials: 'include',
            signal: controller.signal,
          }
        );

        if (res.status === 404) {
          throw new Error('請求情報が見つかりませんでした。');
        }
        if (!res.ok) {
          throw new Error(`請求情報の取得に失敗しました（HTTP ${res.status}）。`);
        }

        const raw = await res.json();
        if (!isPaymentRequestRecord(raw)) {
          throw new Error('請求データの形式が不正です。');
        }

        const normalized = {
          paymentRequestId: raw.paymentRequestId,
          amount: raw.amount,
          message: typeof raw.message === 'string' ? raw.message : '',
          requesterAccountNumber: raw.requesterAccountNumber,
          requesterName:
            typeof raw.requesterName === 'string' ? raw.requesterName : undefined,
          requesterIcon:
            typeof raw.requesterIcon === 'string' ? raw.requesterIcon : '',
          createdAt: raw.createdAt,
          payerAccountNumber: raw.payerAccountNumber ?? null,
          transferId: raw.transferId ?? null,
          paidAt: raw.paidAt ?? null,
        };

        setRequestData(normalized);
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
  }, [paymentRequestId, normalizedApiBase]);

  const isPaid = Boolean(
    requestData &&
      (requestData.paidAt ||
        requestData.payerAccountNumber ||
        requestData.transferId !== null)
  );

  const handlePay = async () => {
    if (!requestData || submitting || isPaid) return;

    const effectivePayerAccount =
      payerAccountNumber ?? window.__CURRENT_ACCOUNT_NUMBER__ ?? null;

    if (!effectivePayerAccount) {
      setError('支払元の口座情報が確認できません。ログイン状態を確認してください。');
      return;
    }

    setSubmitting(true);
    setError(null);

    const idempotencyKey = createIdempotencyKey(requestData.paymentRequestId);

    try {
      const res = await fetch(
        `${normalizedApiBase}/${encodeURIComponent(requestData.paymentRequestId)}/pay`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Idempotency-Key': idempotencyKey,
          },
          credentials: 'include',
          body: JSON.stringify({
            payerAccountNumber: effectivePayerAccount,
            requestId: idempotencyKey,
            idempotencyKey,
          }),
        }
      );

      let payload = null;
      try {
        payload = await res.json();
      } catch {
        payload = null;
      }

      if (res.status === 409) {
        throw new Error(payload?.message || 'この請求はすでに支払い済みです。');
      }
      if (!res.ok) {
        throw new Error(
          payload?.message || `支払い情報の保存に失敗しました（HTTP ${res.status}）。`
        );
      }

      const saved = payload && typeof payload === 'object' ? payload : {};
      const merged = {
        ...requestData,
        ...saved,
        payerAccountNumber:
          saved.payerAccountNumber ?? effectivePayerAccount ?? requestData.payerAccountNumber,
        transferId: saved.transferId ?? requestData.transferId,
        paidAt: saved.paidAt ?? new Date().toISOString(),
      };

      navigate(
        `${completePath}?paymentRequestId=${encodeURIComponent(merged.paymentRequestId)}`,
        {
          replace: true,
          state: { paymentRequest: merged },
        }
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : '支払い処理に失敗しました。'
      );
      setSubmitting(false);
    }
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

  if (!requestData) return null;

  const requesterDisplay =
    requestData.requesterName ||
    `口座 ${maskAccount(requestData.requesterAccountNumber)}`;
  const avatarContent =
    requestData.requesterIcon || requesterDisplay.trim().charAt(0) || '請';

  return (
    <main className="pay-page">
      <section className="pay-card">
        <div className="pay-top">
          <span className="pay-id">ID: {requestData.paymentRequestId}</span>
          <span className={`pay-badge ${isPaid ? 'is-paid' : ''}`}>
            {isPaid ? '支払い済み' : '未払い'}
          </span>
        </div>

        <header className="pay-requester">
          <div className="pay-avatar" aria-hidden="true">
            {avatarContent}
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
            <dt>請求作成日時</dt>
            <dd>{formatDateTime(requestData.createdAt)}</dd>
          </div>
          {isPaid && (
            <div className="pay-meta-row">
              <dt>支払い日時</dt>
              <dd>{formatDateTime(requestData.paidAt)}</dd>
            </div>
          )}
        </dl>

        {error && (
          <div className="pay-alert" role="alert">
            {error}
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
        ) : (
          <button
            className="pay-btn"
            type="button"
            disabled={submitting}
            onClick={handlePay}
          >
            {submitting && <span className="pay-spinner" aria-hidden="true" />}
            {submitting
              ? '支払い情報を保存中...'
              : `${formatYen(requestData.amount)} を支払う`}
          </button>
        )}
      </section>
    </main>
  );
}