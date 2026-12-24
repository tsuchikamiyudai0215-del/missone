// かざして送金の受け取り側。App.jsx に1つだけ置き、どの画面を開いていても受け取れるようにする。
// 「受け取る」を押すまで、お金は動かない。「受け取らない」は、閉じて元の画面に戻るだけ。
import { useEffect, useState } from 'react';
import { useUsers } from '../store/UsersContext.jsx';
import { useTapReceive } from '../store/tap.js';
import { formatYen } from '../utils.js';
import CheckMark from '../components/CheckMark.jsx';
import TapGlow from '../components/TapGlow.jsx';
import TapOffer from '../components/TapOffer.jsx';
import './TapReceiver.css';

export default function TapReceiver() {
  const { refreshUsers } = useUsers();
  const { state, error, answer, accept, decline, reset } = useTapReceive();
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (state.status === 'completed') refreshUsers().catch(() => {});
    if (state.status === 'declined') reset();
  }, [state.status, refreshUsers, reset]);

  const choose = async (action) => {
    setBusy(true);
    await action(state.id);
    setBusy(false);
  };

  const isResult = state.status === 'completed' || state.status === 'failed';
  return (
    <>
      <TapGlow state={state} />

      {state.status === 'searching' && state.caller && (
        <div className="tap-receiver-caller" role="alert">
          <p>{state.caller.name}さんが送金しようとしています</p>
          <button type="button" onClick={() => answer(state.caller.attempt)}>内容を見る</button>
        </div>
      )}

      {(state.status === 'connected' || isResult) && (
        <div className="tap-receiver">
          <div className="tap-receiver-dialog" role="alertdialog" aria-modal="true" aria-label="かざして送金の受け取り">
            {error && <p className="tap-result-error" role="alert">{error}</p>}
            {state.status === 'connected' && (
              <TapOffer role="receive" state={state} busy={busy} onAccept={() => choose(accept)} onDecline={() => choose(decline)} />
            )}
            {isResult && (
              <section className="tap-result" role="status">
                {state.status === 'completed' ? (
                  <>
                    <CheckMark color="var(--color-success)" />
                    <h2>{formatYen(state.amount)}を受け取りました</h2>
                    <p>{state.partner.name}さんから</p>
                  </>
                ) : <p>{state.error}</p>}
                <button type="button" className="tap-result-close" onClick={reset}>閉じる</button>
              </section>
            )}
          </div>
        </div>
      )}
    </>
  );
}
