// STEP4: 送金可能上限は、自分自身の現在の残高。ただし1回の上限(MAX_AMOUNT)まで。
import { formatYen, MAX_AMOUNT } from '../utils.js';
import './TransferLimit.css';

export default function TransferLimit({ balance }) {
  return (
    <section className="transfer-limit">
      <h2>送金可能な上限額</h2>
      <p>{formatYen(Math.min(balance, MAX_AMOUNT))}</p>
    </section>
  );
}
