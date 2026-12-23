// かざす:送る人が、相手の窓を探しているときの表示
import './TapSearch.css';

const NOTICES = {
  separate: '一度窓を離してから、もう一度近づけてください。',
  crowded: '近くに2人以上います。2つの窓だけを近づけてください。',
};

export default function TapSearch({ title, notice, calling, onCall, onCancel }) {
  return (
    <section className="tap-search">
      <div className="tap-search-waves" aria-hidden="true">
        <span /><span /><span />
      </div>
      <h2>{title}</h2>
      <p role="status">{NOTICES[notice] ?? 'アプリを開いている相手の窓に、横から近づけてください。'}</p>
      <button type="button" className="tap-search-call" onClick={onCall} disabled={calling}>
        {calling ? '相手の画面に知らせています…' : 'つながらないときは、相手の画面に知らせる'}
      </button>
      <button type="button" className="tap-search-cancel" onClick={onCancel}>金額の入力に戻る</button>
    </section>
  );
}
