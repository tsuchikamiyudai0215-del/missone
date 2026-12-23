// かざす:相手の窓を探しているときの表示。近づくほど、向かい合う端が明るくなる
import './TapSearch.css';

const NOTICES = {
  separate: '一度窓を離してから、もう一度近づけてください。',
  crowded: '近くに2人以上います。2つの窓だけを近づけてください。',
};

export default function TapSearch({ title, state, pressing, onPress, onCancel, cancelLabel }) {
  return (
    <section className="tap-search">
      <div className="tap-search-waves" aria-hidden="true">
        <span /><span /><span />
      </div>
      <h2>{title}</h2>
      <p role="status">{NOTICES[state.notice] ?? '相手の窓に、横から近づけてください。'}</p>
      <button type="button" className="tap-search-press" onClick={onPress} disabled={pressing}>
        {pressing ? '相手が押すのを待っています…' : 'つながらないときは、2人で同時に押す'}
      </button>
      <button type="button" className="tap-search-cancel" onClick={onCancel}>{cancelLabel}</button>
    </section>
  );
}
