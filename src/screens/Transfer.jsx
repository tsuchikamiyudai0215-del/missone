// 送金画面(ステップ4・5・6)
//
// URL の /transfer/u2 の「u2」が宛先のユーザ ID。useParams() で取れる。
//
// 資料の分担例に合わせて、部品に分けて担当すると、ぶつからない。
// 部品の名前と props は、作り始める前にチームで合意する(CONTRIBUTING.md の 7 章)。
//   部品                                   受け取る props
//   - 宛先のアイコン・氏名        RecipientHeader  user
//   - 送金できる上限(= 自分の残高) TransferLimit    balance
//   - 金額の入力欄                AmountInput      value, onChange, error
//   - 送金ボタン                  TransferButton   disabled, onClick
//
// データは「この画面が持って、部品に渡す」。部品どうしは直接やり取りしない。
//   const { currentUser, getUserById } = useUsers();
//   const [amount, setAmount] = useState('');
//   <AmountInput value={amount} onChange={setAmount} error={error} />
//   <TransferButton disabled={...} onClick={handleTransfer} />
//
// TODO(ステップ4): 上の部品を作って並べる(金額は下限 0、最初は空。空のときボタンは押せない)
// TODO(ステップ5): 金額のチェックは utils.js の validateAmount() で行う。
//                  送金は UsersContext.jsx に transfer() を作って呼び、完了画面へ移動する
// TODO(ステップ6): 任意でメッセージを添えられるようにする

import { useParams } from 'react-router';
import Todo from '../components/Todo.jsx';

export default function Transfer() {
  const { userId } = useParams();

  return (
    <main className="screen transfer">
      <h1>送金</h1>
      <Todo>ステップ4:宛先(ID: {userId})と金額の入力欄</Todo>
    </main>
  );
}
