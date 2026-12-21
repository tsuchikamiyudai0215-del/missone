// 送金画面 (STEP4・5・6)。
// URL の userId から宛先を取得し、画面側で持つデータを部品へ props で渡す。
// TODO(STEP5): utils.js の validateAmount と UsersContext の transfer を接続する。
// TODO(STEP6): 任意メッセージの入力欄を追加する。
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { useUsers } from '../store/UsersContext.jsx';
import RecipientHeader from '../components/RecipientHeader.jsx';
import TransferLimit from '../components/TransferLimit.jsx';
import AmountInput from '../components/AmountInput.jsx';
import TransferButton from '../components/TransferButton.jsx';
import './Transfer.css';

export default function Transfer() {
  const { userId } = useParams();
  const { currentUser, getUserById } = useUsers();
  const recipient = getUserById(userId);

  // 不明な ID や自分自身には送金できない。
  if (!currentUser || !recipient || recipient.id === currentUser.id) {
    return (
      <main className="screen transfer">
        <h1>送金</h1>
        <p role="alert">この送金先は選択できません。</p>
        <Link className="transfer-back" to="/recipients">送金先を選び直す</Link>
      </main>
    );
  }

  // 宛先が変わったら入力中の金額も初期状態に戻す。
  return <TransferForm key={recipient.id} recipient={recipient} balance={currentUser.balance} />;
}

function TransferForm({ recipient, balance }) {
  const [amount, setAmount] = useState('');
  const [notice, setNotice] = useState('');

  // STEP4 の入力条件のみ。STEP5 で validateAmount に置き換える。
  const disabled = amount === '' || !Number.isSafeInteger(Number(amount)) || Number(amount) < 0;

  function handleAmountChange(value) {
    setAmount(value);
    setNotice('');
  }

  function handleTransfer() {
    // STEP5 で金額の検証・残高の更新・完了画面への遷移を実装する。
    if (!disabled) setNotice('送金処理はSTEP5で実装予定です。');
  }

  return (
    <main className="screen transfer">
      <header className="transfer-heading">
        <Link className="transfer-back" to="/recipients">‹ 送金先一覧</Link>
        <h1>送金</h1>
      </header>
      <div className="transfer-form">
        <RecipientHeader user={recipient} />
        <TransferLimit balance={balance} />
        <AmountInput value={amount} onChange={handleAmountChange} />
        <TransferButton disabled={disabled} onClick={handleTransfer} />
        {notice && <p className="transfer-notice" role="status">{notice}</p>}
      </div>
    </main>
  );
}
