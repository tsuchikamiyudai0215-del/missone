// 割り勘のリンクを開いた画面 URL: /split/割り勘の番号
// 作った人にはリンクの表示、他の人には1人分の支払い画面を出す
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { useUsers } from '../store/UsersContext.jsx';
import { useSplit } from '../store/splits.js';
import { formatYen, validateAmount } from '../utils.js';
import SplitLinkCard from '../components/SplitLinkCard.jsx';
import SplitPayCard from '../components/SplitPayCard.jsx';
import SplitResult from '../components/SplitResult.jsx';
import './Split.css';

export default function Split() {
  const { splitId } = useParams();
  return <SplitScreen key={splitId} splitId={splitId} />;
}

function SplitScreen({ splitId }) {
  const { currentUser, refreshUsers } = useUsers();
  const { split, error, pay } = useSplit(splitId);
  const [submitting, setSubmitting] = useState(false);
  const [payError, setPayError] = useState('');

  async function handlePay() {
    if (submitting) return;
    setSubmitting(true);
    setPayError('');
    try {
      await pay();
    } catch (err) {
      setPayError(err.message);
    } finally {
      setSubmitting(false);
      refreshUsers().catch(() => {});
    }
  }

  if (!split) {
    return (
      <main className="screen split">
        {error
          ? <SplitResult title="割り勘を表示できません" message={error.message} />
          : <p role="status">読み込み中…</p>}
      </main>
    );
  }

  if (split.isOrganizer) {
    return (
      <main className="screen split">
        <Link to="/" className="split-back">‹ ホーム</Link>
        <h1>割り勘リンク</h1>
        <section className="split-summary">
          <span>{split.name}　合計{formatYen(split.totalAmount)}（{split.peopleCount}人）</span>
          <strong>1人 {formatYen(split.amountPerPerson)}</strong>
          <span>{split.slotCount}人が支払うと、自動で締め切ります</span>
        </section>
        {split.status === 'open' ? <SplitLinkCard split={split} /> : (
          <p role="status">{split.status === 'full' ? '全員支払い済みのため、リンクは締め切りました。' : 'リンクは期限切れです。'}</p>
        )}
        <Link to={`/split/${encodeURIComponent(splitId)}/status`} className="split-sub-button">支払い状況を見る</Link>
      </main>
    );
  }

  if (split.myPaidAt) {
    return (
      <main className="screen split">
        <SplitResult success title="支払いが完了しました"
          message={`${split.organizer.name} さんへ ${formatYen(split.amountPerPerson)}（${split.name}）`} />
      </main>
    );
  }
  if (split.status === 'full') {
    return (
      <main className="screen split">
        <SplitResult success title="全員支払い済みです" message="この割り勘は締め切りました。" />
      </main>
    );
  }
  if (split.status === 'expired') {
    return (
      <main className="screen split">
        <SplitResult title="リンクの期限が切れました" message={`${split.organizer.name} さんに、もう一度作ってもらってください。`} />
      </main>
    );
  }

  return (
    <main className="pay-page">
      <SplitPayCard split={split} user={currentUser} error={payError} submitting={submitting} onPay={handlePay}
        balanceError={validateAmount(String(split.amountPerPerson), currentUser.availableBalance ?? currentUser.balance).error} />
    </main>
  );
}
