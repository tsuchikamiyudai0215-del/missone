// 割り勘の支払いが終わった・締め切られた・期限切れのときの表示
import { Link } from 'react-router';
import CheckMark from './CheckMark.jsx';
import './SplitResult.css';

export default function SplitResult({ title, message, success = false }) {
  return (
    <section className={`split-result ${success ? 'is-success' : ''}`} role="status">
      {success
        ? <CheckMark color="var(--color-success)" />
        : <span className="split-result-icon" aria-hidden="true">!</span>}
      <h1>{title}</h1>
      <p>{message}</p>
      <Link to="/">ホームに戻る</Link>
    </section>
  );
}
