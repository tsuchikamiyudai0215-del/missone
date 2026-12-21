// 送金画面(ステップ4・5・6)
//
// URL の /transfer/u2 の「u2」が宛先のユーザ ID。useParams() で取れる。
//
// 資料の分担例に合わせて、部品に分けて担当すると、ぶつからない。
//   - 宛先のアイコン・氏名      … 例: components/RecipientHeader.jsx
//   - 送金できる上限(= 自分の残高)… 例: components/TransferLimit.jsx
//   - 金額の入力欄              … 例: components/AmountInput.jsx
//   - 送金ボタン                … 例: components/TransferButton.jsx
//
// 入力された金額は、この画面で state として持ち、部品に渡す。
//   const [amount, setAmount] = useState('');
//   <AmountInput value={amount} onChange={setAmount} />
//   <TransferButton disabled={amount === ''} ... />
//
// TODO(ステップ4): 上の部品を作って並べる(金額は下限 0、最初は空。空のときボタンは押せない)
// TODO(ステップ5): 残高より大きい金額ならエラーを出す。送金したら残高を増減して完了画面へ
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
