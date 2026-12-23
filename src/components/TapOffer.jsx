// かざす:つながった相手と金額。受け取る人には「受け取る・受け取らない」を出す
import { formatYen } from '../utils.js';
import UserIcon from './UserIcon.jsx';
import './TapOffer.css';

export default function TapOffer({ role, state, busy, onAccept, onDecline, onCancel }) {
  const { partner, amount, message, side } = state;
  return (
    <section className={`tap-offer tap-offer-${role} tap-offer-from-${side ?? 'none'}`}>
      <UserIcon user={partner} size="lg" />
      <h2>{role === 'send' ? `${partner.name}さんに送ります` : `${partner.name}さんから`}</h2>
      <p className="tap-offer-amount">{formatYen(amount)}</p>
      {message && <p className="tap-offer-message">{message}</p>}
      {role === 'send' ? (
        <>
          <p role="status">相手が受け取るのを待っています…</p>
          <button type="button" className="tap-offer-sub" onClick={onCancel}>送るのをやめる</button>
        </>
      ) : (
        <>
          <button type="button" className="tap-offer-main" onClick={onAccept} disabled={busy}>
            {busy ? '受け取っています…' : '受け取る'}
          </button>
          <button type="button" className="tap-offer-sub" onClick={onDecline} disabled={busy}>受け取らない</button>
        </>
      )}
    </section>
  );
}
