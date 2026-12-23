// 割り勘の支払い状況の画面(作った人だけ) URL: /split/割り勘の番号/status
import { Link, Navigate, useParams } from 'react-router';
import { useSplit } from '../store/splits.js';
import { formatYen } from '../utils.js';
import SplitLinkCard from '../components/SplitLinkCard.jsx';
import SplitProgress from '../components/SplitProgress.jsx';
import SplitResult from '../components/SplitResult.jsx';
import './Split.css';

export default function SplitStatus() {
  const { splitId } = useParams();
  return <SplitStatusScreen key={splitId} splitId={splitId} />;
}

function SplitStatusScreen({ splitId }) {
  const { split, error } = useSplit(splitId);

  // 作った人以外が開いたら、支払い画面へ移す
  if (split && !split.isOrganizer) return <Navigate to={`/split/${encodeURIComponent(splitId)}`} replace />;

  return (
    <main className="screen split">
      <Link to="/request-history" className="split-back">‹ 取引履歴</Link>
      {!split && (error
        ? <SplitResult title="割り勘を表示できません" message={error.message} />
        : <p role="status">割り勘を読み込んでいます…</p>)}
      {split && (
        <>
          <h1>{split.name}</h1>
          <p className="split-description">
            合計{formatYen(split.totalAmount)}（{split.peopleCount}人）・1人{formatYen(split.amountPerPerson)}
          </p>
          <SplitProgress split={split} />
          {split.status === 'open' && <SplitLinkCard split={split} />}
        </>
      )}
    </main>
  );
}
