// かざして送金の画面
//
// 送る人:金額を入れる → 「本当に送信しますか?」 → 窓を近づける → 相手が受け取ると送金完了
// 受け取る人:窓を近づける → 相手と金額を見て「受け取る」か「受け取らない」
// お金が動くのは「受け取る」を押したときだけ。それまでは、やめても離れても何も起きない。
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useUsers } from '../store/UsersContext.jsx';
import { useTap } from '../store/tap.js';
import { prepareTransferCompleteSound } from '../store/transferCompleteSound.js';
import { formatYen, validateAmount } from '../utils.js';
import AmountInput from '../components/AmountInput.jsx';
import MessageInput from '../components/MessageInput.jsx';
import TapOffer from '../components/TapOffer.jsx';
import TapSearch from '../components/TapSearch.jsx';
import TransferButton from '../components/TransferButton.jsx';
import TransferLimit from '../components/TransferLimit.jsx';
import './Transfer.css';
import './Tap.css';

export default function Tap() {
  const [role, setRole] = useState('send');
  const [sending, setSending] = useState(null); // 確認が終わった送金の内容 { amount, message }
  const [notice, setNotice] = useState('');

  const changeRole = (nextRole) => {
    setRole(nextRole);
    setNotice('');
  };

  return (
    <main className="screen tap">
      <header className="transfer-heading">
        <Link className="transfer-back" to="/">‹ ホーム</Link>
        <h1>かざして送金</h1>
      </header>

      {notice && <p className="tap-notice" role="alert">{notice}</p>}

      {role === 'receive' ? <TapReceive onChangeRole={changeRole} /> : sending ? (
        <TapSend {...sending} onBack={(message = '') => { setSending(null); setNotice(message); }} />
      ) : (
        <>
          <TapRoles role="send" onChange={changeRole} />
          <TapSendForm onConfirm={(content) => { setNotice(''); setSending(content); }} />
        </>
      )}
    </main>
  );
}

function TapRoles({ role, onChange }) {
  return (
    <div className="tap-roles" role="group" aria-label="送るか受け取るか">
      <button type="button" aria-pressed={role === 'send'} onClick={() => onChange('send')}>送る</button>
      <button type="button" aria-pressed={role === 'receive'} onClick={() => onChange('receive')}>受け取る</button>
    </div>
  );
}

function TapSendForm({ onConfirm }) {
  const { currentUser } = useUsers();
  const [amount, setAmount] = useState('');
  const [message, setMessage] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const { amount: validAmount, error } = validateAmount(amount, currentUser.availableBalance);

  const confirm = () => {
    if (validAmount === null) return setConfirmOpen(false);
    prepareTransferCompleteSound(); // 音は、ボタンを押したときに準備しないと鳴らせない
    onConfirm({ amount: validAmount, message: message.trim() });
  };

  return (
    <div className="transfer-form">
      <TransferLimit balance={currentUser.availableBalance} />
      <AmountInput value={amount} onChange={setAmount} error={error} />
      <MessageInput value={message} onChange={setMessage} maxLength={100} />
      <TransferButton disabled={validAmount === null} onClick={() => setConfirmOpen(true)} />

      {confirmOpen && (
        <div className="transfer-confirm-overlay" role="presentation" onClick={() => setConfirmOpen(false)}>
          <div
            className="transfer-confirm-dialog"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="tap-confirm-title"
            aria-describedby="tap-confirm-description"
            onClick={(event) => event.stopPropagation()}
          >
            <h2 id="tap-confirm-title">送金確認</h2>
            <p id="tap-confirm-description">本当に送信しますか？<br />{validAmount !== null && formatYen(validAmount)}</p>
            <div className="transfer-confirm-buttons">
              <button type="button" className="transfer-confirm-no" onClick={() => setConfirmOpen(false)}>いいえ</button>
              <button type="button" className="transfer-confirm-yes" onClick={confirm}>はい</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function TapSend({ amount, message, onBack }) {
  const navigate = useNavigate();
  const { refreshUsers } = useUsers();
  const { state, error, press } = useTap({ role: 'send', amount, message });

  useEffect(() => {
    if (state.status === 'completed') {
      refreshUsers().catch(() => {});
      navigate('/complete', { replace: true, state: { amount, message, playCompletionSound: true } });
    }
    if (state.status === 'declined') onBack('受け取られませんでした。お金は動いていません。');
    if (state.status === 'failed') onBack(state.error);
  }, [state.status]); // 結果が決まったときに1回だけ動かす

  return (
    <TapStage state={state} error={error}>
      {state.status === 'searching' && (
        <TapSearcher title={`${formatYen(amount)} を送ります`} state={state} press={press} onCancel={() => onBack()} cancelLabel="金額の入力に戻る" />
      )}
      {state.status === 'connected' && <TapOffer role="send" state={state} onCancel={() => onBack()} />}
    </TapStage>
  );
}

function TapReceive({ onChangeRole }) {
  const navigate = useNavigate();
  const { refreshUsers } = useUsers();
  const { state, error, press, accept, decline } = useTap({ role: 'receive' });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (state.status === 'completed') refreshUsers().catch(() => {});
    if (state.status === 'declined') navigate('/', { replace: true });
  }, [state.status]); // 結果が決まったときに1回だけ動かす

  const handleAccept = async () => {
    setBusy(true);
    await accept(state.id);
    setBusy(false);
  };

  return (
    <TapStage state={state} error={error}>
      {state.status === 'searching' && (
        <>
          <TapRoles role="receive" onChange={onChangeRole} />
          <TapSearcher title="受け取る準備ができました" state={state} press={press} onCancel={() => navigate('/')} cancelLabel="やめる" />
        </>
      )}
      {state.status === 'connected' && (
        <TapOffer role="receive" state={state} busy={busy} onAccept={handleAccept} onDecline={() => decline(state.id)} />
      )}
      {(state.status === 'completed' || state.status === 'failed') && (
        <section className="tap-result" role="status">
          {state.status === 'completed' ? (
            <>
              <p className="tap-result-mark" aria-hidden="true">✓</p>
              <h2>{formatYen(state.amount)} を受け取りました</h2>
              <p>{state.partner.name}さんから</p>
            </>
          ) : <p>{state.error}</p>}
          <button type="button" className="tap-result-home" onClick={() => navigate('/')}>ホームに戻る</button>
        </section>
      )}
    </TapStage>
  );
}

/** 「同時に押す」を押した後、相手を待つ3秒の間だけ押せなくする */
function TapSearcher({ press, ...props }) {
  const [pressing, setPressing] = useState(false);

  useEffect(() => {
    if (!pressing) return undefined;
    const timer = setTimeout(() => setPressing(false), 3000);
    return () => clearTimeout(timer);
  }, [pressing]);

  return <TapSearch {...props} pressing={pressing} onPress={() => { press(); setPressing(true); }} />;
}

/** 相手の窓と向かい合う端を光らせる */
function TapStage({ state, error, children }) {
  const connected = ['connected', 'completed'].includes(state.status);
  return (
    <div className="tap-stage">
      {state.side && (
        <span
          className={`tap-glow tap-glow-${state.side}${connected ? ' tap-glow-connected' : ''}`}
          ref={(element) => element?.style.setProperty('--tap-closeness', connected ? 1 : state.closeness)}
          aria-hidden="true"
        />
      )}
      {error && <p className="tap-notice" role="alert">{error}</p>}
      {children}
    </div>
  );
}
