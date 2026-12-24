// 請求の詳細に出す、再発行する前の古いリンクの一覧
//
// 使い方: <PreviousRequests requests={request.previousRequests} />  … 新しい順。なければ何も出さない
import './PreviousRequests.css';

const formatter = new Intl.DateTimeFormat('ja-JP', {
  month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit',
});

export default function PreviousRequests({ requests = [] }) {
  if (requests.length === 0) return null;
  return (
    <section className="previous-requests">
      <h2>以前のリンク（再発行済み）</h2>
      <ul>
        {requests.map((request, index) => (
          <li key={request.paymentRequestId}>
            <strong>{requests.length - index}回目</strong>
            <span>
              {formatter.format(new Date(request.createdAt))} 発行 → {formatter.format(new Date(request.expiresAt))} 期限切れ
            </span>
          </li>
        ))}
      </ul>
      <p>以前のリンクは無効です。支払いは、今のリンクからだけ受け付けます。</p>
    </section>
  );
}
