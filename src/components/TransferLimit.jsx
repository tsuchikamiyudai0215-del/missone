// STEP4: 送金できる上限は、自分の利用可能残高。
import { formatYen } from '../utils.js';
import './TransferLimit.css';

export default function TransferLimit({ balance }) {
  return (
    <section className="transfer-limit">
      <h2>利用可能残高</h2>
      <p>{formatYen(balance)}</p>
    </section>
  );
}
