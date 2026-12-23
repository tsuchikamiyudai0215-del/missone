import { Link, useLocation } from 'react-router';
import './PayExpired.css';

const EXPIRATION_MS = 72 * 60 * 60 * 1000;

function isExpiredByCreatedAt(createdAt, nowMs = Date.now()) {
  if (!createdAt) return true;
  const createdMs = new Date(createdAt).getTime();
  if (Number.isNaN(createdMs)) return true;
  return nowMs - createdMs >= EXPIRATION_MS;
}

export default function PayExpired() {
  const location = useLocation();
  const createdAt = location.state?.createdAt ?? null;

  const createdMs = createdAt ? new Date(createdAt).getTime() : NaN;
  const hasValidCreatedAt = Number.isFinite(createdMs);
  const expiredAtText = hasValidCreatedAt
    ? new Date(createdMs + EXPIRATION_MS).toLocaleString('ja-JP')
    : null;
  const expired = isExpiredByCreatedAt(createdAt);

  return (
    <main className="screen pay-expired" aria-labelledby="expired-title">
      <div className="pay-expired__card">
        <span className="pay-expired__badge">
          {expired ? 'EXPIRED' : 'CHECK'}
        </span>
        <h1 id="expired-title" className="pay-expired__title">
          この請求リンクは無効です
        </h1>
        <p className="pay-expired__message">
          支払いの期限(発行から72時間)が過ぎました。請求した人に、新しいリンクを送ってもらってください。
        </p>
        {expiredAtText && (
          <p className="pay-expired__meta">期限日時: {expiredAtText}</p>
        )}
        <Link to="/" className="pay-expired__button">
          ホームに戻る
        </Link>
      </div>
    </main>
  );
}