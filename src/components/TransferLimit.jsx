// STEP4: 送金できる上限は、自分の利用可能残高。ただし1回の上限(MAX_AMOUNT)まで。
import { formatYen, MAX_AMOUNT } from '../utils.js';
import './TransferLimit.css';

export default function TransferLimit({ balance }) {
  return (
    <section className="transfer-limit">
      <h2>利用可能残高{balance > MAX_AMOUNT && `（1回の上限は${formatYen(MAX_AMOUNT)}）`}</h2>
      <p>{formatYen(balance)}</p>
    </section>
  );
}
