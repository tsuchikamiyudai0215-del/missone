// かざして送る画面
//
// 金額を入れる → 「本当に送信しますか?」 → 窓を近づける → 相手が「受け取る」を押すと送金完了
// 相手はアプリを開いているだけでよい(受け取り側の表示は TapReceiver.jsx)。
// お金が動くのは、相手が「受け取る」を押したときだけ。それまでは、やめても離れても何も起きない。
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useUsers } from '../store/UsersContext.jsx';
import { useTapSend } from '../store/tap.js';
import { prepareTransferCompleteSound } from '../store/transferCompleteSound.js';
import { formatYen, validateAmount } from '../utils.js';
import AmountInput from '../components/AmountInput.jsx';
import MessageInput from '../components/MessageInput.jsx';
import SendMethodTabs from '../components/SendMethodTabs.jsx';
import TapGlow from '../components/TapGlow.jsx';
import TapOffer from '../components/TapOffer.jsx';
import TapSearch from '../components/TapSearch.jsx';
import TransferButton from '../components/TransferButton.jsx';
import TransferLimit from '../components/TransferLimit.jsx';
import './Transfer.css';
import './Tap.css';

const CALL_TIME = 15000; // 相手の画面に知らせが出ている時間(ミリ秒)。server/tap.js の CALL_WINDOW と同じ

export default function Tap() {
  const [sending, setSending] = useState(null); // 確認が終わった送金の内容 { amount, message }
  const [notice, setNotice] = useState('');

  const start = (content) => {
    setNotice('');
    setSending(content);
  };
  const goBack = (message = '') => {
    setSending(null);
    setNotice(message);
  };

  return (
    <main className="screen tap">
      <header className="transfer-heading">
        <Link className="transfer-back" to="/">‹ ホーム</Link>
        <h1>かざして送金</h1>
      </header>
      {!sending && <SendMethodTabs />}
      {notice && <p className="tap-notice" role="alert">{notice}</p>}
      {sending ? <TapSend {...sending} onBack={goBack} /> : <TapSendForm onConfirm={start} />}
    </main>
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
  const { state, error, call } = useTapSend({ amount, message });
  const [calling, setCalling] = useState(false);

  useEffect(() => {
    if (state.status === 'completed') {
      refreshUsers().catch(() => {});
      navigate('/complete', { replace: true, state: { amount, message, playCompletionSound: true } });
    }
    if (state.status === 'declined') onBack('受け取られませんでした。お金は動いていません。');
    if (state.status === 'failed') onBack(state.error);
  }, [state.status]); // 結果が決まったときに1回だけ動かす

  useEffect(() => {
    if (!calling) return undefined;
    const timer = setTimeout(() => setCalling(false), CALL_TIME);
    return () => clearTimeout(timer);
  }, [calling]);

  return (
    <div className="tap-stage">
      <TapGlow state={state} />
      {error && <p className="tap-notice" role="alert">{error}</p>}
      {state.status === 'searching' && (
        <TapSearch
          title={`${formatYen(amount)} を送ります`}
          notice={state.notice}
          calling={calling}
          onCall={() => { call(); setCalling(true); }}
          onCancel={() => onBack()}
        />
      )}
      {state.status === 'connected' && <TapOffer role="send" state={state} onCancel={() => onBack()} />}
    </div>
  );
}
