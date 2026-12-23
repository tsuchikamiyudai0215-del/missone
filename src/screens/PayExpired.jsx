
import { Link, useLocation } from 'react-router';
import { useEffect, useState } from 'react';
import './PayExpired.css';

// ここを変更するだけで有効期限を設定できる
const EXPIRATION_SECONDS = 72 * 60 * 60;
const EXPIRATION_MS = EXPIRATION_SECONDS * 1000;

function isExpiredByCreatedAt(createdAt, nowMs = Date.now()) {
  if (!createdAt) return true;

  const createdMs = new Date(createdAt).getTime();

  if (Number.isNaN(createdMs)) return true;

  return nowMs - createdMs >= EXPIRATION_MS;
}

export default function PayExpired() {
  const location = useLocation();
  const createdAt = location.state?.createdAt ?? null;

  const [now, setNow] = useState(Date.now());

  // 1秒ごとに期限を確認
  useEffect(() => {
    const timer = setInterval(() => {
      setNow(Date.now());
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  const createdMs = createdAt
    ? new Date(createdAt).getTime()
    : NaN;

  const hasValidCreatedAt = Number.isFinite(createdMs);

  const expiredAtText = hasValidCreatedAt
    ? new Date(createdMs + EXPIRATION_MS).toLocaleString('ja-JP')
    : null;

  const expired = isExpiredByCreatedAt(createdAt, now);

  return (
    <main className="screen pay-expired" aria-labelledby="expired-title">
      <div className="pay-expired__card">

        <span className="pay-expired__badge">
          {expired ? 'EXPIRED' : 'CHECK'}
        </span>

        <h1 id="expired-title" className="pay-expired__title">
          {expired
            ? 'この請求リンクは無効です'
            : 'この請求リンクは有効です'}
        </h1>

        <p className="pay-expired__message">
          {expired
            ? `支払いの期限（発行から${EXPIRATION_SECONDS}秒）が過ぎました。請求した人に、新しいリンクを送ってもらってください。`
            : `この請求リンクはまだ有効です。発行から${EXPIRATION_SECONDS}秒経過すると無効になります。`}
        </p>

        {expiredAtText && (
          <p className="pay-expired__meta">
            期限日時: {expiredAtText}
          </p>
        )}

        <Link to="/" className="pay-expired__button">
          ホームに戻る
        </Link>

      </div>
    </main>
  );
}
