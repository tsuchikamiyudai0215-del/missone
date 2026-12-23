// 自分の口座に届いたお金を調べる
import { useCallback, useEffect, useRef, useState } from 'react';
import { apiFetch } from './session.js';

// どこまで知らせたか(送金ID)を、口座ごとにブラウザへ覚えておく。閉じている間に届いた分も、次に開いたときに分かる
const seenKey = (accountNumber) => `receivedSeen:${accountNumber}`;

/** まだ知らせていない受け取りを返す。残高が変わったときだけ、サーバーに聞く */
export function useReceived({ accountNumber, balance }) {
  const [items, setItems] = useState([]);
  const lastSeen = useRef(localStorage.getItem(seenKey(accountNumber)));

  useEffect(() => {
    let active = true;
    (async () => {
      const query = lastSeen.current === null ? '' : `?after=${lastSeen.current}`;
      const response = await apiFetch(`/api/received${query}`, { cache: 'no-store' });
      if (!response.ok) return;
      const received = await response.json();
      if (!active) return;
      lastSeen.current = String(received.latestId);
      localStorage.setItem(seenKey(accountNumber), lastSeen.current);
      if (received.items.length) setItems((current) => [...current, ...received.items]);
    })().catch(() => {}); // 失敗しても、次に残高が変わったときにまとめて知らせる
    return () => { active = false; };
  }, [accountNumber, balance]);

  const clear = useCallback(() => setItems([]), []);
  return { items, clear };
}
