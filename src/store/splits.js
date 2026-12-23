// 割り勘APIの窓口。1人分の金額・枠の数・期限はサーバーが確定する。
import { useCallback, useEffect, useRef, useState } from 'react';
import { formatYen } from '../utils.js';
import { deadlineFormatter } from './paymentRequests.js';
import { apiFetch } from './session.js';

// 誰かが払ったときに、開いている画面が自動で変わるようにする間隔(ミリ秒)
const REFRESH_INTERVAL = 2000;

async function requestJson(url, options) {
  let response;
  let payload;
  try {
    response = await apiFetch(url, { cache: 'no-store', ...options });
    payload = await response.json();
  } catch {
    throw new Error('サーバーに接続できません。通信状況を確認してください。');
  }
  if (!response.ok) {
    const message = typeof payload?.error === 'string' ? payload.error : '割り勘の処理に失敗しました。';
    throw Object.assign(new Error(message), { status: response.status });
  }
  return payload;
}

const splitUrl = (splitId) => '/api/splits/' + encodeURIComponent(splitId);

/** 割り勘を作る。peopleCount は自分を含む人数 */
export async function createSplit({ name, totalAmount, peopleCount }) {
  const { split } = await requestJson('/api/splits', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, totalAmount, peopleCount }),
  });
  return split;
}

/** 自分が作った割り勘の一覧(新しい順) */
export async function getSplits() {
  return (await requestJson('/api/splits')).splits;
}

/** 割り勘 1 件を取り出し、開いている間は最新に保つ。{ split, error, pay } を返す */
export function useSplit(splitId) {
  const [split, setSplit] = useState(null);
  const [error, setError] = useState(null);
  const version = useRef(0);

  // 後から始めた通信の結果だけを使う(支払い前に始めた取得が、支払い後の表示を戻さないように)
  const load = useCallback(async (options, path = '') => {
    const current = ++version.current;
    try {
      const payload = await requestJson(splitUrl(splitId) + path, options);
      if (current === version.current) {
        setSplit(payload.split);
        setError(null);
      }
    } catch (err) {
      if (current === version.current) setError(err);
      throw err;
    }
  }, [splitId]);

  const paying = useRef(false);

  useEffect(() => {
    const refresh = () => {
      if (!paying.current) load().catch(() => {});
    };
    refresh();
    const timer = setInterval(() => {
      if (!document.hidden) refresh();
    }, REFRESH_INTERVAL);
    return () => {
      clearInterval(timer);
      version.current += 1;
    };
  }, [load]);

  const pay = useCallback(async () => {
    paying.current = true;
    try {
      await load({ method: 'POST' }, '/pay');
    } finally {
      paying.current = false;
    }
  }, [load]);

  return { split, error, pay };
}

export function getSplitLink(splitId) {
  return new URL('/split/' + encodeURIComponent(splitId), window.location.origin).href;
}

/** リンクをコピーしたときに一緒に貼り付けられる文 */
export function getSplitShareText(split) {
  return [
    `${split.organizer.name}さんから割り勘のお願いです。`,
    `${split.name}:1人${formatYen(split.amountPerPerson)}(合計${formatYen(split.totalAmount)}・${split.peopleCount}人)`,
    `お支払い期限:${deadlineFormatter.format(new Date(split.expiresAt))}`,
    '',
    getSplitLink(split.splitId),
  ].join('\n');
}
